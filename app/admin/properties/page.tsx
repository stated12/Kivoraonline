import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { PROP_STATUS } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
export const metadata = { title: "Properties", robots: { index: false } };
export const dynamic = "force-dynamic";
const ST = ["submitted", "published", "paused", "rejected", "draft"];
export default async function Properties({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/properties", "ops_admin"), sp = await searchParams, st = ST.includes(sp.status || "") ? sp.status! : "submitted";
  const { data } = await db().from("properties").select("id,name,type,city,state,status,updated_at,suppliers(name,status)").eq("status", st).order("updated_at").limit(100);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Properties</h1>
    <div className="mt-3 flex flex-wrap gap-2">{ST.map((s) => <Link key={s} href={`/admin/properties?status=${s}`} className={`chip ${s === st ? "chip-ok" : ""}`}>{PROP_STATUS[s]}</Link>)}</div>
    <div className="mt-4 space-y-3">{(data || []).map((x: any) => <Link key={x.id} href={`/admin/properties/${x.id}`} className="card block p-4"><p className="font-bold">{x.name}</p><p className="text-sm text-muted">{x.type} · {x.city}{x.state ? ", " + x.state : ""} · {x.suppliers?.name}</p><p className="mt-1 flex flex-wrap gap-2 text-xs"><span className="chip">{PROP_STATUS[x.status]}</span>{x.suppliers?.status !== "approved" && <span className="chip chip-warn">Supplier not approved</span>}<span className="text-muted">Updated {dayFmt(x.updated_at)}</span></p></Link>)}
      {!data?.length && <p className="card p-4 text-sm text-muted">Nothing here.</p>}</div></div></>);
}
