import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { SUPPLIER_STATUS } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
export const metadata = { title: "Suppliers", robots: { index: false } };
export const dynamic = "force-dynamic";
const ST = ["submitted", "more_info", "approved", "rejected", "suspended"];
export default async function Suppliers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/suppliers", "ops_admin"), sp = await searchParams, st = ST.includes(sp.status || "") ? sp.status! : "submitted";
  const { data } = await db().from("suppliers").select("id,name,kind,city,contact_name,status,plan,created_at").eq("status", st).order("created_at").limit(100);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Suppliers</h1>
    <div className="mt-3 flex flex-wrap gap-2">{ST.map((s) => <Link key={s} href={`/admin/suppliers?status=${s}`} className={`chip ${s === st ? "chip-ok" : ""}`}>{SUPPLIER_STATUS[s]}</Link>)}</div>
    <div className="mt-4 space-y-3">{(data || []).map((s: any) => <Link key={s.id} href={`/admin/suppliers/${s.id}`} className="card block p-4"><p className="font-bold">{s.name}</p><p className="text-sm text-muted">{s.kind.replace(/_/g, " ")} · {s.city} · {s.contact_name}</p><p className="mt-1 flex flex-wrap gap-2 text-xs"><span className="chip">{SUPPLIER_STATUS[s.status]}</span>{s.plan === "pro" && <span className="chip chip-ok">Pro</span>}<span className="text-muted">Applied {dayFmt(s.created_at)}</span></p></Link>)}
      {!data?.length && <p className="card p-4 text-sm text-muted">Nothing here.</p>}</div></div></>);
}
