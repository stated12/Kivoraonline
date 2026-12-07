import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
export const metadata = { title: "Audit log", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Audit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/audit", "ops_admin"), q = ((await searchParams).q || "").trim().replace(/[%,()]/g, "").slice(0, 60);
  let qq = db().from("audit_logs").select("id,actor_id,action,target,detail,created_at").order("id", { ascending: false }).limit(200); if (q) qq = qq.ilike("action", `%${q}%`);
  const { data } = await qq;
  return (<><AdminNav roles={p.roles} /><div className="wrap py-6"><h1 className="text-3xl">Audit log</h1><form className="mt-3 flex gap-2"><input name="q" defaultValue={q} placeholder="Filter by action" className="input" /><button className="btn btn-dark">Filter</button></form>
    <div className="mt-4 space-y-2">{(data || []).map((a: any) => <div key={a.id} className="card p-3 text-sm"><p><b>{a.action}</b> <span className="text-muted">· {dateFmt(a.created_at, "Asia/Kolkata")}</span></p><p className="break-all text-xs text-muted">actor {a.actor_id || "system"}{a.target ? ` · target ${a.target}` : ""}{a.detail ? ` · ${JSON.stringify(a.detail).slice(0, 200)}` : ""}</p></div>)}{!data?.length && <p className="text-sm text-muted">No entries.</p>}</div></div></>);
}
