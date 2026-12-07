-- KivoraHQ.online (travel) database, part 1 of 5: core, identity, suppliers. Run the parts in order. Safe to re-run.
-- Use a NEW Supabase project for this site. Do not run this in the kivorahq.com project.
create extension if not exists pgcrypto;
create table if not exists tv_rate_limits (key text primary key, window_start timestamptz not null default now(), hits int not null default 0);
create or replace function tv_rate_hit(p_key text, p_window int, p_max int) returns boolean language plpgsql security definer set search_path = public as $$
declare r tv_rate_limits;
begin
  insert into tv_rate_limits(key) values (p_key) on conflict (key) do nothing;
  select * into r from tv_rate_limits where key = p_key for update;
  if r.window_start < now() - make_interval(secs => p_window) then update tv_rate_limits set window_start = now(), hits = 1 where key = p_key; return true; end if;
  if r.hits >= p_max then return false; end if;
  update tv_rate_limits set hits = hits + 1 where key = p_key; return true;
end $$;
create table if not exists tv_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table if not exists tv_audit_logs (id bigserial primary key, actor_id uuid, action text not null, target text, detail jsonb, created_at timestamptz not null default now());
create index if not exists tv_audit_created on tv_audit_logs(created_at desc);
create table if not exists tv_profiles (id uuid primary key, email text, full_name text, phone text, country text, email_optout boolean not null default false, suspended boolean not null default false, created_at timestamptz not null default now());
create table if not exists tv_user_roles (user_id uuid not null, role text not null check (role in ('super_admin','ops_admin','finance_admin','content_editor','support_agent')), granted_by uuid, created_at timestamptz not null default now(), primary key (user_id, role));
create table if not exists tv_notifications (id bigserial primary key, user_id uuid not null, title text not null, body text, href text, read_at timestamptz, created_at timestamptz not null default now());
create index if not exists tv_notif_user on tv_notifications(user_id, created_at desc);
create table if not exists tv_email_log (id bigserial primary key, user_id uuid, kind text, ok boolean, detail text, created_at timestamptz not null default now());
create index if not exists tv_email_log_c on tv_email_log(created_at desc);

create table if not exists tv_suppliers (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null,
  kind text not null check (kind in ('hotel','guesthouse','hostel','homestay','villa','apartment','tour_operator','taxi_operator','car_rental','bus_operator','travel_partner')),
  name text not null, legal_name text not null, address text not null, city text not null, state text, country text not null default 'IN', tax_id text,
  contact_name text not null, contact_phone text not null, contact_email text not null, website text, licence_note text,
  status text not null default 'submitted' check (status in ('submitted','more_info','approved','rejected','suspended')), review_note text, reviewed_by uuid, reviewed_at timestamptz, created_at timestamptz not null default now());
create index if not exists tv_suppliers_status on tv_suppliers(status, created_at);
create table if not exists tv_supplier_members (supplier_id uuid not null references tv_suppliers(id) on delete cascade, user_id uuid not null, role text not null default 'staff' check (role in ('owner','manager','staff')), created_at timestamptz not null default now(), primary key (supplier_id, user_id));
create index if not exists tv_sm_user on tv_supplier_members(user_id);
create table if not exists tv_supplier_documents (id uuid primary key default gen_random_uuid(), supplier_id uuid not null references tv_suppliers(id) on delete cascade, kind text not null, path text not null, uploaded_by uuid, status text not null default 'pending' check (status in ('pending','ok','rejected')), note text, created_at timestamptz not null default now());
create table if not exists tv_supplier_agreements (id uuid primary key default gen_random_uuid(), supplier_id uuid not null references tv_suppliers(id) on delete cascade, version text not null, accepted_by uuid not null, accepted_at timestamptz not null default now(), terms jsonb);

create or replace function tv_has_role(p_user uuid, p_roles text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tv_user_roles where user_id = p_user and (role = any(p_roles) or role = 'super_admin')) $$;
create or replace function tv_is_member(p_supplier uuid, p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tv_supplier_members where supplier_id = p_supplier and user_id = p_user) $$;
-- First owner bootstrap: only works when no super admin exists yet. The app calls it only for the verified OWNER_EMAIL.
create or replace function tv_bootstrap_owner(p_user uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from tv_user_roles where role = 'super_admin') then return false; end if;
  insert into tv_user_roles(user_id, role, granted_by) values (p_user, 'super_admin', p_user);
  insert into tv_audit_logs(actor_id, action, target) values (p_user, 'owner_bootstrapped', p_user::text); return true;
end $$;
insert into tv_settings(key, value) values ('fees', '{"service_fee_percent": 0}'), ('booking', '{"hold_minutes": 15, "supplier_confirm_hours": 24}') on conflict (key) do nothing;
