-- Part 6 of 7: cancellation, supplier decision, refunds, maintenance, settlements, reviews.
create or replace function tv_refund_amount(p_id uuid, p_by text) returns bigint language plpgsql stable security definer set search_path = public as $$
declare b tv_bookings; hrs numeric; first_night bigint; amt bigint;
begin
  select * into b from tv_bookings where id = p_id; if b.payment_status <> 'paid' then return 0; end if;
  if p_by in ('supplier','admin','system') then return b.total_minor - b.refunded_minor; end if;
  hrs := extract(epoch from ((b.check_in::timestamp at time zone 'Asia/Kolkata') - now())) / 3600;
  first_night := round(coalesce((b.price_snapshot->'nights'->0->>'price')::bigint, 0) * (1 + coalesce((b.price_snapshot->>'tax_percent')::numeric, 0) / 100));
  amt := case b.cancel_policy
    when 'flexible' then case when hrs >= 24 then b.total_minor else greatest(b.total_minor - first_night, 0) end
    when 'moderate' then case when hrs >= 120 then b.total_minor when hrs >= 48 then round(b.total_minor * 0.5) else 0 end
    when 'strict' then case when hrs >= 168 then round(b.total_minor * 0.5) else 0 end
    else 0 end;
  return least(greatest(amt, 0), b.total_minor - b.refunded_minor);
end $$;

create or replace function tv_booking_cancel(p_booking uuid, p_actor uuid, p_by text, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare b tv_bookings; amt bigint;
begin
  select * into b from tv_bookings where id = p_booking for update; if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if b.status not in ('pending_payment','awaiting_supplier','confirmed') then return jsonb_build_object('ok', false, 'error', 'not_cancellable'); end if;
  if p_by = 'user' and b.check_in <= (now() at time zone 'Asia/Kolkata')::date and b.status = 'confirmed' and b.cancel_policy <> 'flexible' then null; end if;
  amt := tv_refund_amount(p_booking, p_by);
  perform tv_release(p_booking);
  update tv_bookings set status = 'cancelled', cancel_reason = left(p_reason, 500), cancelled_by = p_by, hold_expires_at = null, supplier_deadline = null,
    payment_status = case when amt > 0 then 'refund_pending' else payment_status end, updated_at = now() where id = p_booking;
  if amt > 0 then insert into tv_refunds (booking_id, amount_minor, reason) values (p_booking, amt, 'Cancellation by ' || p_by); end if;
  insert into tv_booking_events (booking_id, kind, actor, note) values (p_booking, 'cancelled', p_by, coalesce(left(p_reason, 500), '') || case when amt > 0 then ' | refund queued ' || amt else ' | no refund due' end);
  return jsonb_build_object('ok', true, 'refund_minor', amt);
end $$;

create or replace function tv_booking_supplier_decide(p_booking uuid, p_actor uuid, p_accept boolean, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare b tv_bookings;
begin
  select * into b from tv_bookings where id = p_booking for update; if not found or b.status <> 'awaiting_supplier' then return jsonb_build_object('ok', false, 'error', 'not_pending'); end if;
  if p_accept then
    update tv_bookings set status = 'confirmed', supplier_deadline = null, updated_at = now() where id = p_booking;
    insert into tv_booking_events (booking_id, kind, actor, note) values (p_booking, 'confirmed', 'supplier', null);
    return jsonb_build_object('ok', true, 'status', 'confirmed');
  end if;
  perform tv_release(p_booking);
  update tv_bookings set status = 'declined', cancel_reason = left(p_reason, 500), cancelled_by = 'supplier', supplier_deadline = null, payment_status = 'refund_pending', updated_at = now() where id = p_booking;
  insert into tv_refunds (booking_id, amount_minor, reason) values (p_booking, b.total_minor, 'Declined by property');
  insert into tv_booking_events (booking_id, kind, actor, note) values (p_booking, 'declined', 'supplier', left(p_reason, 500));
  return jsonb_build_object('ok', true, 'status', 'declined');
end $$;

create or replace function tv_booking_refund_done(p_refund uuid, p_rzp text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r tv_refunds; b tv_bookings; ratio numeric; sp bigint; cm bigint; fe bigint; spr bigint; fer bigint; cmr bigint;
begin
  select * into r from tv_refunds where id = p_refund for update; if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if r.status = 'done' then return jsonb_build_object('ok', true, 'replay', true); end if;
  select * into b from tv_bookings where id = r.booking_id for update;
  update tv_refunds set status = 'done', rzp_refund_id = p_rzp, done_at = now() where id = p_refund;
  update tv_bookings set refunded_minor = refunded_minor + r.amount_minor, payment_status = case when refunded_minor + r.amount_minor >= total_minor then 'refunded' else 'partially_refunded' end, updated_at = now() where id = b.id;
  if exists (select 1 from tv_ledger_entries where booking_id = b.id and kind = 'customer_charge') then
    ratio := r.amount_minor::numeric / b.total_minor;
    select coalesce(sum(amount_minor) filter (where kind = 'supplier_payable'), 0), coalesce(sum(amount_minor) filter (where kind = 'commission'), 0), coalesce(sum(amount_minor) filter (where kind = 'service_fee'), 0) into sp, cm, fe from tv_ledger_entries where booking_id = b.id and kind in ('supplier_payable','commission','service_fee') and amount_minor > 0;
    spr := round(sp * ratio); fer := round(fe * ratio); cmr := r.amount_minor - spr - fer;
    insert into tv_ledger_entries (booking_id, supplier_id, kind, amount_minor) values (b.id, b.supplier_id, 'refund_customer', -r.amount_minor), (b.id, b.supplier_id, 'refund_supplier_payable', -spr), (b.id, b.supplier_id, 'refund_commission', -cmr), (b.id, b.supplier_id, 'refund_service_fee', -fer);
  end if;
  insert into tv_booking_events (booking_id, kind, actor, note) values (b.id, 'refunded', 'system', r.amount_minor::text);
  return jsonb_build_object('ok', true);
end $$;

create or replace function tv_maintenance() returns jsonb language plpgsql security definer set search_path = public as $$
declare x record; e int := 0; d int := 0; c int := 0;
begin
  for x in select id from tv_bookings where status = 'pending_payment' and hold_expires_at < now() for update skip locked loop
    perform tv_release(x.id); update tv_bookings set status = 'expired', hold_expires_at = null, updated_at = now() where id = x.id;
    insert into tv_booking_events (booking_id, kind, actor, note) values (x.id, 'expired', 'system', 'Payment hold expired'); e := e + 1; end loop;
  for x in select id, total_minor from tv_bookings where status = 'awaiting_supplier' and supplier_deadline < now() for update skip locked loop
    perform tv_release(x.id); update tv_bookings set status = 'declined', cancel_reason = 'No response from property in time', cancelled_by = 'system', supplier_deadline = null, payment_status = 'refund_pending', updated_at = now() where id = x.id;
    insert into tv_refunds (booking_id, amount_minor, reason) values (x.id, x.total_minor, 'Property did not respond in time');
    insert into tv_booking_events (booking_id, kind, actor, note) values (x.id, 'declined', 'system', 'Auto-declined, full refund queued'); d := d + 1; end loop;
  update tv_bookings set status = 'completed', updated_at = now() where status = 'confirmed' and check_out < (now() at time zone 'Asia/Kolkata')::date; get diagnostics c = row_count;
  return jsonb_build_object('expired', e, 'declined', d, 'completed', c);
end $$;

create or replace function tv_settlement_create(p_supplier uuid, p_actor uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare amt bigint; sid uuid;
begin
  select coalesce(sum(l.amount_minor), 0) into amt from tv_ledger_entries l join tv_bookings b on b.id = l.booking_id
    where l.supplier_id = p_supplier and l.settlement_id is null and l.kind in ('supplier_payable','refund_supplier_payable') and b.check_out < (now() at time zone 'Asia/Kolkata')::date;
  if amt <= 0 then return jsonb_build_object('ok', false, 'error', 'nothing_due'); end if;
  insert into tv_supplier_settlements (supplier_id, amount_minor, created_by) values (p_supplier, amt, p_actor) returning id into sid;
  update tv_ledger_entries l set settlement_id = sid from tv_bookings b where b.id = l.booking_id and l.supplier_id = p_supplier and l.settlement_id is null and l.kind in ('supplier_payable','refund_supplier_payable') and b.check_out < (now() at time zone 'Asia/Kolkata')::date;
  return jsonb_build_object('ok', true, 'settlement_id', sid, 'amount_minor', amt);
end $$;

create or replace function tv_review_create(p_user uuid, p_booking uuid, p_rating int, p_title text, p_body text) returns jsonb language plpgsql security definer set search_path = public as $$
declare b tv_bookings;
begin
  select * into b from tv_bookings where id = p_booking and user_id = p_user;
  if not found or b.status not in ('confirmed','completed') or b.payment_status not in ('paid') or b.check_out >= (now() at time zone 'Asia/Kolkata')::date then return jsonb_build_object('ok', false, 'error', 'not_eligible'); end if;
  if p_rating < 1 or p_rating > 5 then return jsonb_build_object('ok', false, 'error', 'bad_rating'); end if;
  insert into tv_reviews (booking_id, property_id, user_id, rating, title, body) values (p_booking, b.property_id, p_user, p_rating, left(p_title, 120), left(p_body, 2000)) on conflict (booking_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'already'); end if;
  return jsonb_build_object('ok', true);
end $$;
