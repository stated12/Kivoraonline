# Rollback notes
All SQL is additive and re-runnable. To undo part 8 only: drop table tv_partner_clicks, tv_partner_links, tv_plan_orders; alter table tv_suppliers drop column plan, drop column plan_until; drop function tv_plan_paid(text,text,bigint).
Earlier parts: restore the Supabase backup taken before running them (Project -> Database -> Backups). Code: redeploy the previous Vercel deployment (Deployments -> Promote).
