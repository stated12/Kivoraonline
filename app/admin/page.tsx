import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/session";
import { rupee, BOOKING_STATUS, todayIST } from "@/lib/travel";
import AdminNav from "@/components/AdminNav";
export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";
const cnt = async (t: string, f?: (q: any) => any) => { let q = db().from(t).select("*", { count: "exact", head: true }); if (f) q = f(q); const { count } = await q; return count || 0; };
/** Sums ledger amounts by kind, paging past the 1000-row API limit. */
async function ledger(kinds: string[]) {
  const sums: Record<string, number> = {}; for (let from = 0; from < 200000; from += 1000) { const { data } = await db().from("ledger_entries").select("kind,amount_minor").in("kind", kinds).order("id").range(from, from + 999); for (const r of data || []) sums[r.kind] = (sums[r.kind] || 0) + Number(r.amount_minor); if (!data || data.length < 1000) break; }
  return sums;
}
export default async function Admin() {
  const p = await requireStaff("/admin"), week = new Date(Date.now() - 7 * 86400000).toISOString();
  const [sup, prop, pendRef, failRef, tickets, clicks, pro, bk, L] = await Promise.all([
    cnt("suppliers", (q) => q.eq("status", "submitted")), cnt("properties", (q) => q.eq("status", "submitted")), cnt("refunds", (q) => q.eq("status", "pending")), cnt("refunds", (q) => q.eq("status", "failed")),
    cnt("support_tickets", (q) => q.in("status", ["open", "waiting"])), cnt("partner_clicks", (q) => q.gte("created_at", week)), cnt("suppliers", (q) => q.eq("plan", "pro").gte("plan_until", todayIST())),
    Promise.all(Object.keys(BOOKING_STATUS).map(async (s) => [s, await cnt("bookings", (q) => q.eq("status", s))] as const)), ledger(["customer_charge", "refund_customer", "commission", "refund_commission"])]);
  const money = can(p, "ops_admin", "finance_admin"), gross = (L.customer_charge || 0) + (L.refund_customer || 0), comm = (L.commission || 0) + (L.refund_commission || 0);
  const tile = (t: string, n: number | string, href?: string, warn = false) => { const inner = <><p className="text-xs font-bold text-muted">{t}</p><p className={`mt-1 text-2xl font-extrabold ${warn ? "text-red-700" : ""}`}>{n}</p></>; return href ? <Link key={t} href={href} className="card block p-4">{inner}</Link> : <div key={t} className="card p-4">{inner}</div>; };
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-4xl py-6"><h1 className="text-3xl">Admin</h1><p className="text-sm text-muted">Signed in as {p.email}. Roles: {p.roles.join(", ")}.</p>
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tile("Suppliers to review", sup, "/admin/suppliers", sup > 0)}{tile("Properties to review", prop, "/admin/properties", prop > 0)}{tile("Open tickets", tickets, "/admin/tickets", tickets > 0)}
      {tile("Refunds pending", pendRef, "/admin/refunds", pendRef > 0)}{tile("Refunds failed", failRef, "/admin/refunds", failRef > 0)}{tile("Partner clicks (7 days)", clicks, "/admin/providers#links")}
      {tile("Pro hosts", pro, can(p, "super_admin") ? "/admin/users" : undefined)}{money && tile("Gross booking value (net of refunds)", rupee(gross))}{money && tile("Commission earned (net)", rupee(comm))}</div>
    <h2 className="mt-6 text-xl">Bookings by status</h2><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{bk.map(([s, n]) => <Link key={s} href={`/admin/bookings?status=${s}`} className="card p-3"><p className="text-xs text-muted">{BOOKING_STATUS[s]}</p><p className="text-xl font-extrabold">{n}</p></Link>)}</div>
    <p className="mt-4 text-xs text-muted">Money figures come from the ledger (customer charges and commission, less refunds). Test or demo bookings are included if any exist.</p></div></>);
}
