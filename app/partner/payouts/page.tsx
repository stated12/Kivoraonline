import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/session";
import { rupee } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import PartnerNav from "@/components/PartnerNav";
export const metadata = { title: "Payouts", robots: { index: false } };
export default async function Payouts() {
  const { sup } = await requireSupplier("/partner/payouts"), K = ["supplier_payable", "refund_supplier_payable"];
  const [{ data: led }, { data: set }] = await Promise.all([db().from("ledger_entries").select("id,kind,amount_minor,settlement_id,created_at, bookings(ref,check_out,properties(name))").eq("supplier_id", sup.id).in("kind", K).order("created_at", { ascending: false }).limit(200), db().from("supplier_settlements").select("*").eq("supplier_id", sup.id).order("created_at", { ascending: false }).limit(50)]);
  const rows = led || [], sum = (f: (r: any) => boolean) => rows.filter(f).reduce((a: number, r: any) => a + Number(r.amount_minor), 0), open = sum((r) => !r.settlement_id), settled = sum((r) => !!r.settlement_id);
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Payouts" /><h1 className="text-3xl">Payouts</h1><p className="mt-1 text-sm text-muted">Amount owed to you is the booking amount plus tax, minus Kivora commission, minus any refunds. Payouts are made by Kivora after guest check-out. This page is read-only.</p>
    <div className="mt-4 grid grid-cols-2 gap-3"><div className="card p-4"><p className="text-2xl font-bold">{rupee(open)}</p><p className="text-sm text-muted">Not yet paid out</p></div><div className="card p-4"><p className="text-2xl font-bold">{rupee(settled)}</p><p className="text-sm text-muted">Included in payouts</p></div></div>
    <h2 className="mt-6 text-xl">Payouts made</h2><div className="mt-2 space-y-2">{(set || []).map((s: any) => <div key={s.id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span>{dayFmt(s.created_at)}{s.paid_ref ? ` · ref ${s.paid_ref}` : ""}</span><span className="flex items-center gap-2"><b>{rupee(s.amount_minor)}</b><span className={`chip ${s.status === "paid" ? "chip-ok" : "chip-warn"}`}>{s.status === "paid" ? "Paid" : "Being prepared"}</span></span></div>)}{!(set || []).length && <p className="card p-4 text-sm text-muted">No payouts yet.</p>}</div>
    <h2 className="mt-6 text-xl">Ledger</h2><div className="mt-2 space-y-2">{rows.map((r: any) => <div key={r.id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span>{r.bookings?.properties?.name} · {r.bookings?.ref}<span className="block text-muted">{r.kind === "supplier_payable" ? "Booking" : "Refund"} · {dayFmt(r.created_at)}{r.settlement_id ? " · paid out" : ""}</span></span><b>{rupee(r.amount_minor)}</b></div>)}{!rows.length && <p className="card p-4 text-sm text-muted">Nothing yet.</p>}</div></div>);
}
