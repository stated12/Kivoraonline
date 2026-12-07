\set QUIET 1
\pset format unaligned
\pset tuples_only on
set client_min_messages = warning;
truncate tv_suppliers, tv_commission_rules cascade;
insert into tv_commission_rules (percent) values (10);
insert into tv_suppliers (id, owner_id, legal_name, name, kind, status, address, city, contact_name, contact_phone, contact_email) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-00000000ffff','S Pvt','S','hotel','approved','a','Goa','n','1','s@x.com');
insert into tv_properties (id, supplier_id, slug, name, type, address, city, country, status, tax_percent, booking_mode, cancel_policy) values ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','p1','Prop One','hotel','a','Goa','IN','published',12,'instant','moderate'),('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a1','p2','Prop Req','hotel','a','Goa','IN','published',0,'request','flexible');
insert into tv_room_types (id, property_id, name, units) values ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000b1','Deluxe',2),('00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000b2','Std',1);
insert into tv_rate_plans (id, room_type_id, name) values ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','EP'),('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000c2','EP');
insert into tv_rates (rate_plan_id, day, price_minor) select '00000000-0000-0000-0000-0000000000d1', d::date, 300000 from generate_series(current_date+10, current_date+30, interval '1 day') d;
insert into tv_rates (rate_plan_id, day, price_minor) select '00000000-0000-0000-0000-0000000000d2', d::date, 100000 from generate_series(current_date+10, current_date+30, interval '1 day') d;
insert into tv_inventory (room_type_id, day, total) select '00000000-0000-0000-0000-0000000000c1', d::date, 2 from generate_series(current_date+10, current_date+30, interval '1 day') d;
insert into tv_inventory (room_type_id, day, total) select '00000000-0000-0000-0000-0000000000c2', d::date, 1 from generate_series(current_date+10, current_date+30, interval '1 day') d;
\echo quote:
select tv_quote('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,2,0)->>'total_minor';
\echo expect 672000 ; bad occupancy:
select tv_quote('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,5,0)->>'error';
\echo not_available (unrated dates):
select tv_quote('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+40,current_date+42,1,2,0)->>'error';
\echo search dated (1 row):
select count(*), min(offer_total) from tv_search('goa',null,current_date+12,current_date+14,2,0,1,null,null,null,false,'price',20,0);
\echo price_changed:
select tv_booking_create('00000000-0000-0000-0000-00000000aaa1','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,2,0,'A','a@x.com','','',1,'idem-0001')->>'error';
\echo create:
select tv_booking_create('00000000-0000-0000-0000-00000000aaa1','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,2,0,'A','a@x.com','','',672000,'idem-0001')->>'ok';
\echo replay same id:
select tv_booking_create('00000000-0000-0000-0000-00000000aaa1','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,2,0,'A','a@x.com','','',672000,'idem-0001')->>'replay';
\echo booked 1,1 :
select string_agg(booked::text, ',') from tv_inventory where room_type_id='00000000-0000-0000-0000-0000000000c1' and day in (current_date+12, current_date+13);
\echo second then third booking (units=2) third should be not_available:
select tv_booking_create('00000000-0000-0000-0000-00000000aaa2','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,2,0,'B','b@x.com','','',672000,'idem-0002')->>'ok';
select tv_booking_create('00000000-0000-0000-0000-00000000aaa3','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date+12,current_date+14,1,2,0,'C','c@x.com','','',672000,'idem-0003')->>'error';
\echo pay first:
select tv_booking_paid(id,'o1','pay1',672000)->>'status' from tv_bookings where idempotency_key='idem-0001';
\echo pay replay:
select tv_booking_paid(id,'o1','pay1',672000)->>'replay' from tv_bookings where idempotency_key='idem-0001';
\echo ledger (672000,583200? payable=sub600000+tax72000-comm60000=612000, comm 60000, fee 0):
select string_agg(kind||'='||amount_minor, ' ' order by id) from tv_ledger_entries;
\echo cancel moderate >=120h -> full refund 672000:
select tv_booking_cancel(id, null, 'user', 'plans')->>'refund_minor' from tv_bookings where idempotency_key='idem-0001';
select tv_booking_refund_done(id,'rfnd1')->>'ok' from tv_refunds;
select tv_booking_refund_done(id,'rfnd1')->>'replay' from tv_refunds;
select status||'/'||payment_status||'/'||refunded_minor from tv_bookings where idempotency_key='idem-0001';
\echo ledger net must be zero for booking1:
select sum(amount_minor) from tv_ledger_entries l join tv_bookings b on b.id=l.booking_id where b.idempotency_key='idem-0001' and kind in ('customer_charge','refund_customer');
select sum(amount_minor) from tv_ledger_entries l join tv_bookings b on b.id=l.booking_id where b.idempotency_key='idem-0001' and kind not in ('customer_charge','refund_customer');
\echo inventory released (booking2 holds 1):
select string_agg(booked::text, ',') from tv_inventory where room_type_id='00000000-0000-0000-0000-0000000000c1' and day in (current_date+12, current_date+13);
\echo late payment on cancelled booking1 -> refund_queued:
select tv_booking_paid(id,'o1','pay-late',672000)->>'status' from tv_bookings where idempotency_key='idem-0001';
\echo request mode: create, pay, decline -> refund:
select tv_booking_create('00000000-0000-0000-0000-00000000aaa4','00000000-0000-0000-0000-0000000000c2','00000000-0000-0000-0000-0000000000d2',current_date+12,current_date+13,1,2,0,'D','d@x.com','','',100000,'idem-0004')->>'ok';
select tv_booking_paid(id,'o4','pay4',100000)->>'status' from tv_bookings where idempotency_key='idem-0004';
select tv_booking_supplier_decide(id,null,false,'full')->>'status' from tv_bookings where idempotency_key='idem-0004';
select status||'/'||payment_status from tv_bookings where idempotency_key='idem-0004';
\echo maintenance: expire booking2 hold + auto decline:
update tv_bookings set hold_expires_at = now() - interval '1 min' where idempotency_key='idem-0002';
select tv_maintenance()::text;
select status from tv_bookings where idempotency_key='idem-0002';
\echo settlement: make a past completed stay
insert into tv_bookings (id,user_id,property_id,supplier_id,room_type_id,rate_plan_id,check_in,check_out,guest_name,guest_email,subtotal_minor,tax_minor,total_minor,cancel_policy,booking_mode,price_snapshot,idempotency_key,status,payment_status) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-00000000aaa9','00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-0000000000d1',current_date-5,current_date-3,'Z','z@x.com',100000,0,100000,'flexible','instant','{}','idem-past','confirmed','paid');
select tv_ledger_charge('00000000-0000-0000-0000-0000000000e1');
select tv_settlement_create('00000000-0000-0000-0000-0000000000a1', null)::text;
select tv_settlement_create('00000000-0000-0000-0000-0000000000a1', null)->>'error';
select tv_maintenance()::text;
\echo review before/after completion:
select tv_review_create('00000000-0000-0000-0000-00000000aaa9','00000000-0000-0000-0000-0000000000e1',5,'Great','ok')->>'ok';
select tv_review_create('00000000-0000-0000-0000-00000000aaa9','00000000-0000-0000-0000-0000000000e1',5,'Great','ok')->>'error';
select tv_review_create('00000000-0000-0000-0000-00000000aaa1','00000000-0000-0000-0000-0000000000e1',5,'x','x')->>'error';
