\pset tuples_only on
\pset format unaligned
set client_min_messages = warning;
select 'definer: ' || string_agg(proname || '=' || prosecdef, ',') from pg_proc where proname in ('tv_has_role','tv_is_member');
update tv_properties set status='draft' where slug='p2';
insert into tv_user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000aa01','finance_admin') on conflict do nothing;
set role anon;
select 'anon props (1):' || count(*) from tv_properties;
select 'anon bookings: ' || (select count(*) from tv_bookings) ;
