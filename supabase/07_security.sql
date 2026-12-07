-- Part 7 of 7: row level security (deny by default), grants, storage buckets. Re-runnable.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'tv\_%' loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
end $$;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant execute on function tv_has_role(uuid, text[]), tv_is_member(uuid, uuid) to authenticated;

-- Public catalogue (read only)
grant select on tv_destinations, tv_properties, tv_property_media, tv_room_types, tv_articles, tv_reviews to anon, authenticated;
drop policy if exists pub_dest on tv_destinations; create policy pub_dest on tv_destinations for select using (true);
drop policy if exists pub_prop on tv_properties; create policy pub_prop on tv_properties for select using (status = 'published' or tv_is_member(supplier_id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','ops_admin']));
drop policy if exists pub_media on tv_property_media; create policy pub_media on tv_property_media for select using (exists (select 1 from tv_properties p where p.id = property_id and p.status = 'published'));
drop policy if exists pub_room on tv_room_types; create policy pub_room on tv_room_types for select using (active and exists (select 1 from tv_properties p where p.id = property_id and p.status = 'published'));
drop policy if exists pub_art on tv_articles; create policy pub_art on tv_articles for select using (status = 'published' and (publish_at is null or publish_at <= now()));
drop policy if exists pub_rev on tv_reviews; create policy pub_rev on tv_reviews for select using (status = 'visible');

-- Own data
grant select on tv_profiles, tv_notifications, tv_bookings, tv_trips, tv_trip_items, tv_saved_items, tv_support_tickets, tv_support_messages, tv_user_roles to authenticated;
drop policy if exists own_prof on tv_profiles; create policy own_prof on tv_profiles for select to authenticated using (id = auth.uid() or tv_has_role(auth.uid(), array['super_admin','ops_admin','support_agent']));
drop policy if exists own_role on tv_user_roles; create policy own_role on tv_user_roles for select to authenticated using (user_id = auth.uid() or tv_has_role(auth.uid(), array['super_admin']));
drop policy if exists own_note on tv_notifications; create policy own_note on tv_notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists own_bk on tv_bookings; create policy own_bk on tv_bookings for select to authenticated using (user_id = auth.uid() or tv_is_member(supplier_id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','ops_admin','finance_admin','support_agent']));
drop policy if exists own_trip on tv_trips; create policy own_trip on tv_trips for select to authenticated using (user_id = auth.uid() or exists (select 1 from tv_trip_members m where m.trip_id = id and m.user_id = auth.uid()));
drop policy if exists own_tripi on tv_trip_items; create policy own_tripi on tv_trip_items for select to authenticated using (exists (select 1 from tv_trips t where t.id = trip_id and (t.user_id = auth.uid() or exists (select 1 from tv_trip_members m where m.trip_id = t.id and m.user_id = auth.uid()))));
drop policy if exists own_saved on tv_saved_items; create policy own_saved on tv_saved_items for select to authenticated using (user_id = auth.uid());
drop policy if exists own_tk on tv_support_tickets; create policy own_tk on tv_support_tickets for select to authenticated using (user_id = auth.uid() or tv_has_role(auth.uid(), array['super_admin','ops_admin','support_agent']));
drop policy if exists own_tkm on tv_support_messages; create policy own_tkm on tv_support_messages for select to authenticated using (exists (select 1 from tv_support_tickets t where t.id = ticket_id and (t.user_id = auth.uid() and not internal or tv_has_role(auth.uid(), array['super_admin','ops_admin','support_agent']))));

-- Supplier portal (own supplier only). Writes always go through server routes with checks.
grant select on tv_suppliers, tv_supplier_members, tv_supplier_documents, tv_supplier_agreements, tv_rate_plans, tv_rates, tv_inventory, tv_supplier_settlements to authenticated;
drop policy if exists sup_self on tv_suppliers; create policy sup_self on tv_suppliers for select to authenticated using (owner_id = auth.uid() or tv_is_member(id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','ops_admin','finance_admin']));
drop policy if exists sup_mem on tv_supplier_members; create policy sup_mem on tv_supplier_members for select to authenticated using (user_id = auth.uid() or tv_has_role(auth.uid(), array['super_admin','ops_admin']));
drop policy if exists sup_doc on tv_supplier_documents; create policy sup_doc on tv_supplier_documents for select to authenticated using (tv_is_member(supplier_id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','ops_admin']));
drop policy if exists sup_agr on tv_supplier_agreements; create policy sup_agr on tv_supplier_agreements for select to authenticated using (tv_is_member(supplier_id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','ops_admin']));
drop policy if exists sup_plan on tv_rate_plans; create policy sup_plan on tv_rate_plans for select to authenticated using (exists (select 1 from tv_room_types r join tv_properties p on p.id = r.property_id where r.id = room_type_id and tv_is_member(p.supplier_id, auth.uid())));
drop policy if exists sup_rate on tv_rates; create policy sup_rate on tv_rates for select to authenticated using (exists (select 1 from tv_rate_plans rp join tv_room_types r on r.id = rp.room_type_id join tv_properties p on p.id = r.property_id where rp.id = rate_plan_id and tv_is_member(p.supplier_id, auth.uid())));
drop policy if exists sup_inv on tv_inventory; create policy sup_inv on tv_inventory for select to authenticated using (exists (select 1 from tv_room_types r join tv_properties p on p.id = r.property_id where r.id = room_type_id and tv_is_member(p.supplier_id, auth.uid())));
drop policy if exists sup_set on tv_supplier_settlements; create policy sup_set on tv_supplier_settlements for select to authenticated using (tv_is_member(supplier_id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','finance_admin']));

-- Money and internals: staff only. No policy for anon; none for ordinary users.
grant select on tv_payments, tv_refunds, tv_ledger_entries, tv_commission_rules, tv_audit_logs, tv_provider_connections, tv_integration_logs, tv_booking_events, tv_review_reports, tv_settings to authenticated;
drop policy if exists fin_pay on tv_payments; create policy fin_pay on tv_payments for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','finance_admin']) or exists (select 1 from tv_bookings b where b.id = booking_id and b.user_id = auth.uid()));
drop policy if exists fin_ref on tv_refunds; create policy fin_ref on tv_refunds for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','finance_admin']) or exists (select 1 from tv_bookings b where b.id = booking_id and b.user_id = auth.uid()));
drop policy if exists fin_led on tv_ledger_entries; create policy fin_led on tv_ledger_entries for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','finance_admin']));
drop policy if exists fin_com on tv_commission_rules; create policy fin_com on tv_commission_rules for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','finance_admin']));
drop policy if exists adm_aud on tv_audit_logs; create policy adm_aud on tv_audit_logs for select to authenticated using (tv_has_role(auth.uid(), array['super_admin']));
drop policy if exists adm_prov on tv_provider_connections; create policy adm_prov on tv_provider_connections for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','ops_admin']));
drop policy if exists adm_intl on tv_integration_logs; create policy adm_intl on tv_integration_logs for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','ops_admin']));
drop policy if exists own_ev on tv_booking_events; create policy own_ev on tv_booking_events for select to authenticated using (exists (select 1 from tv_bookings b where b.id = booking_id and (b.user_id = auth.uid() or tv_is_member(b.supplier_id, auth.uid()) or tv_has_role(auth.uid(), array['super_admin','ops_admin','support_agent']))));
drop policy if exists adm_rr on tv_review_reports; create policy adm_rr on tv_review_reports for select to authenticated using (tv_has_role(auth.uid(), array['super_admin','ops_admin','support_agent']));
drop policy if exists adm_set on tv_settings; create policy adm_set on tv_settings for select to authenticated using (tv_has_role(auth.uid(), array['super_admin']));
-- tv_rate_limits, tv_email_log, tv_webhook_events, tv_article_versions, tv_featured_placements: RLS on, no policy = only the server (service role) can touch them.

-- Only the server (service role) may run state-changing functions.
grant execute on all functions in schema public to service_role;
insert into storage.buckets (id, name, public) values ('tv-private', 'tv-private', false), ('tv-media', 'tv-media', true) on conflict (id) do nothing;
notify pgrst, 'reload schema';
