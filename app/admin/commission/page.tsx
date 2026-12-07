import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { commissionAdd, commissionToggle, proPrices } from "../actions";
import { errMsg } from "../msg";
export const metadata = { title: "Commission", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Commission({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/commission", "finance_admin"), sp = await searchParams;
  const [{ data: rules }, { data: set }] = await Promise.all([db().from("commission_rules").select("*,suppliers(name)").order("created_at", { ascending: false }).limit(100), db().from("settings").select("value").eq("key", "pro_price_minor").maybeSingle()]);
  const pr = (set?.value || {}) as Record<string, number>, rs = (m: string) => (pr[m] ? String(pr[m] / 100) : "");
  const scope = (r: any) => r.supplier_id ? `Supplier: ${r.suppliers?.name || r.supplier_id}` : r.country ? `Country: ${r.country}` : "Global";
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Commission and prices</h1><div className="mt-2"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <h2 className="mt-4 text-xl">Commission rules</h2><p className="text-sm text-muted">The most specific active rule applies: supplier, then country, then global. Changes affect new bookings only. Allowed range 0 to 50 percent.</p>
    <div className="mt-2 space-y-2">{(rules || []).map((r: any) => <div key={r.id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span><span className="font-bold">{r.percent}%</span> · {scope(r)} {r.active ? <span className="chip chip-ok">Active</span> : <span className="chip">Off</span>}{r.note && <span className="block text-muted">{r.note}</span>}</span>
      <form action={commissionToggle}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="on" value={r.active ? "0" : "1"} /><Submit className="btn btn-line btn-sm" pending="Saving...">{r.active ? "Turn off" : "Turn on"}</Submit></form></div>)}{!rules?.length && <p className="card p-3 text-sm text-muted">No rules.</p>}</div>
    <form action={commissionAdd} className="card mt-3 grid gap-2 p-4 sm:grid-cols-2"><h3 className="text-lg sm:col-span-2">Add rule</h3>
      <div><label className="label" htmlFor="sc">Applies to</label><select id="sc" name="scope" className="input" defaultValue="global"><option value="global">Everyone (global)</option><option value="country">A country</option><option value="supplier">One supplier</option></select></div>
      <div><label className="label" htmlFor="pc">Percent (0 to 50)</label><input id="pc" name="percent" type="number" step="0.1" min="0" max="50" required className="input" /></div>
      <div><label className="label" htmlFor="co">Country code (if country)</label><input id="co" name="country" maxLength={2} className="input uppercase" placeholder="IN" /></div>
      <div><label className="label" htmlFor="si">Supplier ID (if supplier)</label><input id="si" name="supplier_id" maxLength={40} className="input" placeholder="Copy from the supplier page address" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="nt">Note</label><input id="nt" name="note" maxLength={200} className="input" /></div><Submit className="btn btn-dark" pending="Adding...">Add rule</Submit></form>
    <h2 className="mt-6 text-xl">Pro plan prices (rupees)</h2><p className="text-sm text-muted">Charged when a host buys Pro. Applies to new purchases only.</p>
    <form action={proPrices} className="card mt-2 grid gap-2 p-4 sm:grid-cols-3">{["1", "3", "12"].map((m) => <div key={m}><label className="label" htmlFor={"m" + m}>{m} month{m === "1" ? "" : "s"}</label><input id={"m" + m} name={"m" + m} type="number" step="0.01" min="1" max="1000000" required defaultValue={rs(m)} className="input" /></div>)}<div className="sm:col-span-3"><Submit className="btn btn-dark" pending="Saving...">Save prices</Submit></div></form></div></>);
}
