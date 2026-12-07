-- Part 5 of 7: bookings, payments, ledger, and the booking-create / payment-capture logic.
create table if not exists tv_bookings (
  id uuid primary key default gen_random_uuid(), ref text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  user_id uuid not null, property_id uuid not null references tv_properties(id), supplier_id uuid not null references tv_suppliers(id), room_type_id uuid not null references tv_room_types(id), rate_plan_id uuid not null references tv_rate_plans(id),
  check_in date not null, check_out date not null, rooms int not null default 1, adults int not null default 1, children int not null default 0,
  guest_name text not null, guest_email text not null, guest_phone text, special_requests text,
  status text not null default 'pending_payment' check (status in ('pending_payment','awaiting_supplier','confirmed','declined','cancelled','expired','completed','failed')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','refund_pending','partially_refunded','refunded')),
  subtotal_minor bigint not null, tax_minor bigint not null, fee_minor bigint not null default 0, total_minor bigint not null, refunded_minor bigint not null default 0, currency text not null default 'INR',
  cancel_policy text not null, booking_mode text not null, price_snapshot jsonb not null, idempotency_key text not null,
  hold_expires_at timestamptz, supplier_deadline timestamptz, rzp_order_id text, cancel_reason text, cancelled_by text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (user_id, idempotency_key), check (check_out > check_in));
create index if not exists tv_bk_user on tv_bookings(user_id, created_at desc);
create index if not exists tv_bk_sup on tv_bookings(supplier_id, status, check_in);
create index if not exists tv_bk_prop on tv_bookings(property_id, check_in);
create table if not exists tv_booking_events (id bigserial primary key, booking_id uuid not null references tv_bookings(id) on delete cascade, kind text not null, actor text, note text, created_at timestamptz not null default now());
create table if not exists tv_payments (id uuid primary key default gen_random_uuid(), booking_id uuid not null references tv_bookings(id), rzp_order_id text, rzp_payment_id text unique, amount_minor bigint not null, status text not null default 'captured' check (status in ('created','captured','failed')), created_at timestamptz not null default now());
create table if not exists tv_refunds (id uuid primary key default gen_random_uuid(), booking_id uuid not null references tv_bookings(id), amount_minor bigint not null check (amount_minor > 0), reason text, status text not null default 'pending' check (status in ('pending','done','failed')), rzp_refund_id text unique, attempts int not null default 0, last_error text, created_at timestamptz not null default now(), done_at timestamptz);
create table if not exists tv_supplier_settlements (id uuid primary key default gen_random_uuid(), supplier_id uuid not null references tv_suppliers(id), amount_minor bigint not null, status text not null default 'draft' check (status in ('draft','paid')), paid_ref text, paid_at timestamptz, created_by uuid, created_at timestamptz not null default now());
create table if not exists tv_ledger_entries (id bigserial primary key, booking_id uuid not null references tv_bookings(id), supplier_id uuid not null, kind text not null check (kind in ('customer_charge','supplier_payable','commission','service_fee','refund_customer','refund_supplier_payable','refund_commission','refund_service_fee')), amount_minor bigint not null, settlement_id uuid references tv_supplier_settlements(id), created_at timestamptz not null default now());
create index if not exists tv_led_bk on tv_ledger_entries(booking_id);
create index if not exists tv_led_open on tv_ledger_entries(supplier_id) where settlement_id is null;
create table if not exists tv_commission_rules (id uuid primary key default gen_random_uuid(), supplier_id uuid references tv_suppliers(id), country text, kind text, percent numeric not null check (percent between 0 and 50), active boolean not null default true, note text, created_at timestamptz not null default now());
insert into tv_commission_rules (percent, note) select 12, 'Starting default, set by owner before launch' where not exists (select 1 from tv_commission_rules where supplier_id is null and country is null and kind is null);
create table if not exists tv_webhook_events (id text primary key, kind text, created_at timestamptz not null default now());

create or replace function tv_commission_pct(p_supplier uuid, p_country text, p_kind text) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select percent from tv_commission_rules where active and (supplier_id = p_supplier or (supplier_id is null and (country is null or country = p_country) and (kind is null or kind = p_kind)))
    order by (supplier_id is not null) desc, (country is not null) desc, (kind is not null) desc, created_at desc limit 1), 12) $$;

create or replace function tv_release(p_id uuid) returns void language sql security definer set search_path = public as $$
  update tv_inventory i set booked = greatest(i.booked - b.rooms, 0), updated_at = now() from tv_bookings b where b.id = p_id and i.room_type_id = b.room_type_id and i.day >= b.check_in and i.day < b.check_out $$;

create or replace function tv_booking_create(p_user uuid, p_room uuid, p_plan uuid, p_in date, p_out date, p_rooms int, p_adults int, p_children int, p_name text, p_email text, p_phone text, p_req text, p_expected bigint, p_idem text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q jsonb; b tv_bookings; hold int; sid uuid; pk text; rtid uuid;
begin
  if p_idem is null or length(p_idem) < 8 then return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  select * into b from tv_bookings where user_id = p_user and idempotency_key = p_idem;
  if found then return jsonb_build_object('ok', true, 'booking_id', b.id, 'ref', b.ref, 'total_minor', b.total_minor, 'status', b.status, 'replay', true); end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_email), '') = '' then return jsonb_build_object('ok', false, 'error', 'guest_required'); end if;
  perform 1 from tv_inventory where room_type_id = p_room and day >= p_in and day < p_out for update;
  q := tv_quote(p_room, p_plan, p_in, p_out, p_rooms, p_adults, p_children);
  if not (q->>'ok')::boolean then return q; end if;
  if p_expected is distinct from (q->>'total_minor')::bigint then return jsonb_build_object('ok', false, 'error', 'price_changed', 'total_minor', q->>'total_minor'); end if;
  update tv_inventory set booked = booked + p_rooms, updated_at = now() where room_type_id = p_room and day >= p_in and day < p_out;
  select coalesce((value->>'hold_minutes')::int, 15) into hold from tv_settings where key = 'booking'; hold := coalesce(hold, 15);
  insert into tv_bookings (user_id, property_id, supplier_id, room_type_id, rate_plan_id, check_in, check_out, rooms, adults, children, guest_name, guest_email, guest_phone, special_requests, subtotal_minor, tax_minor, fee_minor, total_minor, currency, cancel_policy, booking_mode, price_snapshot, idempotency_key, hold_expires_at)
  values (p_user, (q->>'property_id')::uuid, (q->>'supplier_id')::uuid, p_room, p_plan, p_in, p_out, p_rooms, p_adults, p_children, trim(p_name), lower(trim(p_email)), nullif(trim(p_phone), ''), nullif(trim(p_req), ''), (q->>'subtotal_minor')::bigint, (q->>'tax_minor')::bigint, (q->>'fee_minor')::bigint, (q->>'total_minor')::bigint, q->>'currency', q->>'cancel_policy', q->>'booking_mode', q, p_idem, now() + make_interval(mins => hold))
  returning * into b;
  insert into tv_booking_events (booking_id, kind, actor, note) values (b.id, 'created', 'user', 'Held until payment');
  return jsonb_build_object('ok', true, 'booking_id', b.id, 'ref', b.ref, 'total_minor', b.total_minor, 'status', b.status);
end $$;

create or replace function tv_ledger_charge(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare b tv_bookings; pct numeric; comm bigint; country text; k text;
begin
  select * into b from tv_bookings where id = p_id; if exists (select 1 from tv_ledger_entries where booking_id = p_id and kind = 'customer_charge') then return; end if;
  select p.country, p.type into country, k from tv_properties p where p.id = b.property_id;
  pct := tv_commission_pct(b.supplier_id, country, k); comm := round(b.subtotal_minor * pct / 100);
  insert into tv_ledger_entries (booking_id, supplier_id, kind, amount_minor) values
    (p_id, b.supplier_id, 'customer_charge', b.total_minor), (p_id, b.supplier_id, 'supplier_payable', b.subtotal_minor + b.tax_minor - comm), (p_id, b.supplier_id, 'commission', comm), (p_id, b.supplier_id, 'service_fee', b.fee_minor);
end $$;

create or replace function tv_booking_paid(p_booking uuid, p_order text, p_payment text, p_amount bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare b tv_bookings; hrs int; ns text; rid uuid;
begin
  if exists (select 1 from tv_payments where rzp_payment_id = p_payment) then return jsonb_build_object('ok', true, 'replay', true); end if;
  select * into b from tv_bookings where id = p_booking for update; if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  insert into tv_payments (booking_id, rzp_order_id, rzp_payment_id, amount_minor) values (p_booking, p_order, p_payment, p_amount);
  if b.status = 'pending_payment' and p_amount = b.total_minor then
    select coalesce((value->>'supplier_confirm_hours')::int, 24) into hrs from tv_settings where key = 'booking'; hrs := coalesce(hrs, 24);
    ns := case when b.booking_mode = 'instant' then 'confirmed' else 'awaiting_supplier' end;
    update tv_bookings set status = ns, payment_status = 'paid', hold_expires_at = null, rzp_order_id = p_order, supplier_deadline = case when ns = 'awaiting_supplier' then now() + make_interval(hours => hrs) end, updated_at = now() where id = p_booking;
    perform tv_ledger_charge(p_booking);
    insert into tv_booking_events (booking_id, kind, actor, note) values (p_booking, 'paid', 'system', 'Payment captured'), (p_booking, ns, 'system', case when ns = 'confirmed' then 'Instant booking confirmed' else 'Waiting for the property to confirm' end);
    return jsonb_build_object('ok', true, 'status', ns);
  end if;
  -- Paid but the hold lapsed, the booking was cancelled, or the amount differs: never keep unmatched money, refund it in full.
  update tv_bookings set payment_status = 'refund_pending', updated_at = now() where id = p_booking;
  insert into tv_refunds (booking_id, amount_minor, reason) values (p_booking, p_amount, 'Payment received but booking could not be confirmed') returning id into rid;
  insert into tv_booking_events (booking_id, kind, actor, note) values (p_booking, 'refund_queued', 'system', 'Late or mismatched payment; full refund queued');
  return jsonb_build_object('ok', true, 'status', 'refund_queued', 'refund_id', rid);
end $$;
