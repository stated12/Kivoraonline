import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { rupee, todayIST } from "@/lib/travel";
import { dateFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { settlementCreate, settlementPaid } from "../actions";
import { errMsg } from "../msg";
export const metadata = { title: "Settlements", robots: { index: false } };
export const dynamic = "force-dynamic";
/** Unsettled supplier payable per supplier, paging past the 1000-row API limit. "Due" counts only stays that have ended (same rule as settlement_create). */
async function balances() {
  const today = todayIST(), by: Record<string, { due: number; later: number }> = {};
  for (let from = 0; from < 200000; from += 1000) {
    const { data } = await db().from("ledger_entries").select("id,supplier_id,amount_minor,bookings(check_out)").is("settlement_id", null).in("kind", ["supplier_payable", "refund_supplier_payable"]).order("id").range(from, from + 999);
    for (const r of data || []) { const x = (by[r.supplier_id] ||= { due: 0, later: 0 }); if (r.bookings?.check_out && r.bookings.check_out < today) x.due += Number(r.amount_minor); else x.later += Number(r.amount_minor); }
    if (!data || data.length < 1000) break;
  }
  return by;
}
export default async function Settlements({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/settlements", "finance_admin"), sp = await searchParams, bal = await balances(), ids = Object.keys(bal);
  const [{ data: sups }, { data: sets }] = await Promise.all([ids.length ? db().from("suppliers").select("id,name").in("id", ids) : Promise.resolve({ data: [] }), db().from("supplier_settlements").select("id,supplier_id,amount_minor,status,paid_ref,paid_at,created_at,suppliers(name)").order("created_at", { ascending: false }).limit(60)]);
  const name = (id: string) => (sups || []).find((s: any) => s.id === id)?.name || id;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Settlements</h1><div className="mt-2"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <p className="mt-2 text-sm text-muted">Payable balance is what Kivora owes each supplier after commission, for stays that have ended. Creating a settlement locks those ledger entries into one draft payout. Pay the supplier by bank transfer, then record the bank reference to mark it paid.</p>
    <h2 className="mt-5 text-xl">Balances</h2><div className="mt-2 space-y-2">{ids.sort((a, b) => bal[b].due - bal[a].due).map((id) => <div key={id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span><span className="font-bold">{name(id)}</span><span className="block text-muted">Due now {rupee(bal[id].due)} · after stay ends {rupee(bal[id].later)}</span></span>{bal[id].due > 0 && <form action={settlementCreate}><input type="hidden" name="supplier" value={id} /><Submit className="btn btn-dark btn-sm" pending="Creating...">Create settlement</Submit></form>}</div>)}{!ids.length && <p className="card p-3 text-sm text-muted">No unsettled balances.</p>}</div>
    <h2 className="mt-5 text-xl">Settlements</h2><div className="mt-2 space-y-2">{(sets || []).map((s: any) => <div key={s.id} className="card p-3 text-sm"><p className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">{s.suppliers?.name} · {rupee(s.amount_minor)}</span><span className={`chip ${s.status === "paid" ? "chip-ok" : "chip-warn"}`}>{s.status === "paid" ? "Paid" : "Draft, unpaid"}</span></p><p className="text-muted">Created {dateFmt(s.created_at, "Asia/Kolkata")}{s.paid_at ? ` · paid ${dateFmt(s.paid_at, "Asia/Kolkata")} · ref ${s.paid_ref}` : ""}</p>
      {s.status === "draft" && <form action={settlementPaid} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={s.id} /><input name="paid_ref" className="input flex-1" placeholder="Bank reference (UTR)" required minLength={4} maxLength={80} /><Submit className="btn btn-primary btn-sm" pending="Saving...">Mark paid</Submit></form>}</div>)}{!sets?.length && <p className="card p-3 text-sm text-muted">None yet.</p>}</div></div></>);
}
