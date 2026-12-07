import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { BOOKING_STATUS, rupee } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
export const metadata = { title: "Bookings", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Bookings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/bookings", "ops_admin", "support_agent"), sp = await searchParams;
  const st = Object.keys(BOOKING_STATUS).includes(sp.status || "") ? sp.status! : "", q = (sp.q || "").replace(/[^A-Za-z0-9@._+-]/g, "").slice(0, 80);
  let query = db().from("bookings").select("id,ref,status,payment_status,guest_name,guest_email,check_in,check_out,total_minor,created_at,properties(name)").order("created_at", { ascending: false }).limit(60);
  if (st) query = query.eq("status", st);
  if (q) query = query.or(`ref.ilike.${q.toUpperCase()}%,guest_email.ilike.%${q}%`);
  const { data } = await query;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Bookings</h1>
    <form className="mt-3 flex flex-wrap gap-2"><input name="q" defaultValue={q} className="input flex-1" placeholder="Reference or guest email" maxLength={80} />
      <select name="status" defaultValue={st} className="input w-auto"><option value="">All statuses</option>{Object.entries(BOOKING_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn btn-dark">Search</button></form>
    <div className="mt-4 space-y-3">{(data || []).map((b: any) => <Link key={b.id} href={`/admin/bookings/${b.id}`} className="card block p-4"><p className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">{b.ref} · {b.properties?.name}</span><span className="font-bold">{rupee(b.total_minor)}</span></p><p className="text-sm text-muted">{b.guest_name} · {b.guest_email}</p><p className="mt-1 flex flex-wrap gap-2 text-xs"><span className="chip">{BOOKING_STATUS[b.status]}</span><span className="chip">{b.payment_status.replace(/_/g, " ")}</span><span className="text-muted">{dayFmt(b.check_in)} to {dayFmt(b.check_out)}</span></p></Link>)}
      {!data?.length && <p className="card p-4 text-sm text-muted">No bookings match.</p>}</div><p className="mt-3 text-xs text-muted">Showing the latest 60.</p></div></>);
}
