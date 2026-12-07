-- Part 4 of 7: price quote and search. One place decides price and availability.
create or replace function tv_quote(p_room uuid, p_plan uuid, p_in date, p_out date, p_rooms int, p_adults int, p_children int) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare rt tv_room_types; rp tv_rate_plans; pr tv_properties; n int; ok_n int; nights jsonb; sub bigint; tx bigint; fee bigint; fpct numeric; ms int;
begin
  select * into rt from tv_room_types where id = p_room and active; if not found then return jsonb_build_object('ok', false, 'error', 'room_unavailable'); end if;
  select * into rp from tv_rate_plans where id = p_plan and room_type_id = rt.id and active; if not found then return jsonb_build_object('ok', false, 'error', 'room_unavailable'); end if;
  select * into pr from tv_properties where id = rt.property_id and status = 'published' and exists (select 1 from tv_suppliers s where s.id = tv_properties.supplier_id and s.status = 'approved');
  if not found then return jsonb_build_object('ok', false, 'error', 'room_unavailable'); end if;
  if p_in is null or p_out is null or p_out <= p_in or p_in < current_date then return jsonb_build_object('ok', false, 'error', 'bad_dates'); end if;
  n := p_out - p_in; if n > 30 then return jsonb_build_object('ok', false, 'error', 'too_long'); end if;
  if p_rooms < 1 or p_rooms > least(rt.units, 9) or p_adults < 1 or p_children < 0 or p_adults > rt.max_adults * p_rooms or p_adults + p_children > rt.max_guests * p_rooms then return jsonb_build_object('ok', false, 'error', 'occupancy'); end if;
  select jsonb_agg(jsonb_build_object('day', d::date, 'price', r.price_minor * p_rooms) order by d),
         count(*) filter (where r.price_minor is not null and not r.closed and i.total - i.booked >= p_rooms), sum(r.price_minor * p_rooms)
    into nights, ok_n, sub
  from generate_series(p_in::timestamp, (p_out - 1)::timestamp, interval '1 day') d
  left join tv_rates r on r.rate_plan_id = rp.id and r.day = d::date left join tv_inventory i on i.room_type_id = rt.id and i.day = d::date;
  if ok_n is distinct from n then return jsonb_build_object('ok', false, 'error', 'not_available'); end if;
  select min_stay into ms from tv_rates where rate_plan_id = rp.id and day = p_in; if coalesce(ms, 1) > n then return jsonb_build_object('ok', false, 'error', 'min_stay', 'min_stay', ms); end if;
  select coalesce((value->>'service_fee_percent')::numeric, 0) into fpct from tv_settings where key = 'fees'; fpct := coalesce(fpct, 0);
  tx := round(sub * pr.tax_percent / 100); fee := round(sub * fpct / 100);
  return jsonb_build_object('ok', true, 'property_id', pr.id, 'supplier_id', pr.supplier_id, 'room_type_id', rt.id, 'rate_plan_id', rp.id, 'nights_n', n, 'rooms', p_rooms, 'nights', nights, 'subtotal_minor', sub, 'tax_minor', tx, 'tax_percent', pr.tax_percent, 'fee_minor', fee, 'fee_percent', fpct, 'total_minor', sub + tx + fee,
    'currency', pr.currency, 'cancel_policy', coalesce(rp.cancel_policy, pr.cancel_policy), 'meal_plan', rp.meal_plan, 'booking_mode', pr.booking_mode, 'property_name', pr.name, 'room_name', rt.name, 'plan_name', rp.name, 'quoted_at', now());
end $$;

-- Search: the cheapest available offer per property for the dates and party. Without dates, returns the lowest listed nightly rate in the next 90 days and makes no availability claim.
create or replace function tv_search(p_q text, p_country text, p_in date, p_out date, p_adults int, p_children int, p_rooms int, p_type text, p_max_total bigint, p_meal text, p_free_cancel boolean, p_sort text, p_limit int, p_offset int)
returns table (property_id uuid, slug text, name text, type text, city text, state text, country text, star_rating int, amenities text[], direct_deal text, cancel_policy text, booking_mode text, lat double precision, lng double precision, offer_total bigint, offer_nights int, offer_room text, offer_plan uuid, offer_room_id uuid, meal_plan text, dated boolean, sponsored boolean, rating_avg numeric, rating_n bigint, hero_path text, total bigint)
language plpgsql stable security definer set search_path = public as $$
declare dated boolean := p_in is not null and p_out is not null and p_out > p_in and p_in >= current_date; n int := case when p_in is not null and p_out is not null then p_out - p_in else 0 end;
begin
  if p_in is not null and p_out is not null and n > 30 then dated := false; end if;
  return query
  with props as (
    select p.* from tv_properties p join tv_suppliers s on s.id = p.supplier_id and s.status = 'approved'
    where p.status = 'published' and (nullif(p_country, '') is null or p.country = p_country) and (nullif(p_type, '') is null or p.type = p_type)
      and (nullif(trim(p_q), '') is null or p.name ilike '%' || trim(p_q) || '%' or p.city ilike '%' || trim(p_q) || '%' or coalesce(p.state, '') ilike '%' || trim(p_q) || '%' or exists (select 1 from tv_destinations d where d.id = p.destination_id and d.name ilike '%' || trim(p_q) || '%'))),
  offers as (
    select pr.id pid, rt.id rid, rp.id plid, rt.name rname, rp.meal_plan mp, coalesce(rp.cancel_policy, pr.cancel_policy) cp,
      case when dated then (select sum(r.price_minor) * greatest(1, p_rooms) from generate_series(p_in::timestamp, (p_out - 1)::timestamp, interval '1 day') d join tv_rates r on r.rate_plan_id = rp.id and r.day = d::date) else (select min(r.price_minor) from tv_rates r where r.rate_plan_id = rp.id and r.day between current_date and current_date + 90 and not r.closed) end base,
      pr.tax_percent tp
    from props pr join tv_room_types rt on rt.property_id = pr.id and rt.active join tv_rate_plans rp on rp.room_type_id = rt.id and rp.active
    where (not dated or (
        greatest(1, p_adults) <= rt.max_adults * greatest(1, p_rooms) and greatest(1, p_adults) + greatest(0, p_children) <= rt.max_guests * greatest(1, p_rooms) and greatest(1, p_rooms) <= least(rt.units, 9)
        and (select count(*) from generate_series(p_in::timestamp, (p_out - 1)::timestamp, interval '1 day') d join tv_rates r on r.rate_plan_id = rp.id and r.day = d::date and not r.closed join tv_inventory i on i.room_type_id = rt.id and i.day = d::date and i.total - i.booked >= greatest(1, p_rooms)) = n
        and coalesce((select min_stay from tv_rates where rate_plan_id = rp.id and day = p_in), 1) <= n))
      and (nullif(p_meal, '') is null or rp.meal_plan = p_meal) and (not coalesce(p_free_cancel, false) or coalesce(rp.cancel_policy, pr.cancel_policy) in ('flexible','moderate'))),
  priced as (select o.*, round(o.base * (1 + o.tp / 100)) tot from offers o where o.base is not null),
  best as (select distinct on (pid) * from priced where (p_max_total is null or tot <= p_max_total) order by pid, tot),
  scored as (select b.*, pr.slug, pr.name, pr.type, pr.city, pr.state, pr.country, pr.star_rating, pr.amenities, pr.direct_deal, pr.booking_mode, pr.lat, pr.lng,
      exists (select 1 from tv_featured_placements f where f.property_id = pr.id and f.active and current_date between f.starts and f.ends) spons,
      (select round(avg(v.rating), 1) from tv_reviews v where v.property_id = pr.id and v.status = 'visible') ra, (select count(*) from tv_reviews v where v.property_id = pr.id and v.status = 'visible') rn,
      (select m.path from tv_property_media m where m.property_id = pr.id order by m.sort, m.created_at limit 1) hero
    from best b join props pr on pr.id = b.pid)
  select s.pid, s.slug, s.name, s.type, s.city, s.state, s.country, s.star_rating, s.amenities, s.direct_deal, s.cp, s.booking_mode, s.lat, s.lng, s.tot::bigint, case when dated then n else 1 end, s.rname, s.plid, s.rid, s.mp, dated, s.spons, s.ra, s.rn, s.hero, count(*) over ()
  from scored s
  order by case when p_sort = 'price' then s.tot end asc nulls last, case when p_sort = 'rating' then s.ra end desc nulls last, case when p_sort = 'price_desc' then s.tot end desc nulls last, s.rn desc, s.name
  limit greatest(1, least(p_limit, 50)) offset greatest(p_offset, 0);
end $$;
