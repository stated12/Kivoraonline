import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dayFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
export const metadata = { title: "Tickets", robots: { index: false } };
export const dynamic = "force-dynamic";
const ST = ["open", "waiting", "resolved", "closed"];
export default async function Tickets({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/tickets", "ops_admin", "support_agent"), sp = await searchParams, st = ST.includes(sp.status || "") ? sp.status! : "open";
  const { data } = await db().from("support_tickets").select("id,subject,category,priority,status,created_at,updated_at").eq("status", st).order("updated_at").limit(100);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Tickets</h1>
    <div className="mt-3 flex flex-wrap gap-2">{ST.map((s) => <Link key={s} href={`/admin/tickets?status=${s}`} className={`chip ${s === st ? "chip-ok" : ""}`}>{s}</Link>)}</div>
    <div className="mt-4 space-y-3">{(data || []).map((t: any) => <Link key={t.id} href={`/admin/tickets/${t.id}`} className="card block p-4"><p className="font-bold">{t.subject}</p><p className="mt-1 flex flex-wrap gap-2 text-xs"><span className="chip">{t.category}</span><span className={`chip ${t.priority === "urgent" || t.priority === "high" ? "chip-warn" : ""}`}>{t.priority}</span><span className="text-muted">Opened {dayFmt(t.created_at)} · updated {dayFmt(t.updated_at)}</span></p></Link>)}
      {!data?.length && <p className="card p-4 text-sm text-muted">Nothing here.</p>}</div></div></>);
}
