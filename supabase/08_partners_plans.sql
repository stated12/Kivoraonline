-- Part 8: partner links (affiliate / official sites), outbound click log, supplier plans, budget commission default. Additive and re-runnable.
create table if not exists tv_partner_links (
  id uuid primary key default gen_random_uuid(),
  provider_key text references tv_provider_connections(provider_key) on delete set null,
  kind text not null check (kind in ('stay','flight','bus','train','experience','car','transfer')),
  label text not null, note text,
  url_template text not null check (url_template ~* '^https://'),
  is_affiliate boolean not null default true,
  active boolean not null default false, sort int not null default 0,
  created_at timestamptz not null default now());
create table if not exists tv_partner_clicks (
  id bigserial primary key, link_id uuid references tv_partner_links(id) on delete set null, user_id uuid, query text, created_at timestamptz not null default now());
create table if not exists tv_plan_orders (
  id uuid primary key default gen_random_uuid(), supplier_id uuid not null references tv_suppliers(id), months int not null check (months in (1,3,12)),
  amount_minor bigint not null check (amount_minor > 0), rzp_order_id text unique, rzp_payment_id text unique,
  status text not null default 'created' check (status in ('created','paid','failed')), created_by uuid, created_at timestamptz not null default now(), paid_at timestamptz);
alter table tv_suppliers add column if not exists plan text not null default 'free';
alter table tv_suppliers add column if not exists plan_until date;
do $$ begin if not exists (select 1 from pg_constraint where conname = 'tv_suppliers_plan_chk') then alter table tv_suppliers add constraint tv_suppliers_plan_chk check (plan in ('free','pro')); end if; end $$;
-- Applies a paid plan order exactly once and extends the plan from today or from the current end date, whichever is later.
create or replace function tv_plan_paid(p_order text, p_payment text, p_amount bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare o tv_plan_orders; base date;
begin
  select * into o from tv_plan_orders where rzp_order_id = p_order for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if o.status = 'paid' then return jsonb_build_object('ok', true, 'replay', true); end if;
  if o.amount_minor <> p_amount then return jsonb_build_object('ok', false, 'error', 'amount_mismatch'); end if;
  update tv_plan_orders set status = 'paid', rzp_payment_id = p_payment, paid_at = now() where id = o.id;
  select greatest(coalesce(plan_until, current_date), current_date) into base from tv_suppliers where id = o.supplier_id;
  update tv_suppliers set plan = 'pro', plan_until = (base + (o.months || ' months')::interval)::date where id = o.supplier_id;
  return jsonb_build_object('ok', true);
end $$;
-- Budget commission: 6% for everyone unless a supplier-specific or country rule says otherwise.
update tv_commission_rules set percent = 6, note = 'Default budget commission' where supplier_id is null and country is null and kind is null and note = 'Starting default, set by owner before launch';
insert into tv_commission_rules (percent, note) select 6, 'Default budget commission' where not exists (select 1 from tv_commission_rules where supplier_id is null and country is null and kind is null);
insert into tv_settings (key, value) values ('pro_price_minor', '{"1":49900,"3":129900,"12":449900}'::jsonb) on conflict (key) do nothing;
-- IRCTC has no open API, so trains are an official-site link (no commission, shown as such).
insert into tv_partner_links (kind, label, note, url_template, is_affiliate, active, sort) select 'train', 'IRCTC (official site)', 'Book trains on the official IRCTC site. Kivora does not sell train tickets.', 'https://www.irctc.co.in/nget/train-search', false, true, 1 where not exists (select 1 from tv_partner_links where url_template = 'https://www.irctc.co.in/nget/train-search');
alter table tv_partner_links enable row level security; alter table tv_partner_clicks enable row level security; alter table tv_plan_orders enable row level security;
grant all on tv_partner_links, tv_partner_clicks, tv_plan_orders to service_role; grant usage, select on all sequences in schema public to service_role;
grant execute on function tv_plan_paid(text, text, bigint) to service_role;
notify pgrst, 'reload schema';
