import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { rupee, BOOKING_STATUS, PAY_STATUS } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
export const metadata = { title: "My bookings", robots: { index: false } };
export default async function Bookings() {
  const p = await requireUser("/bookings");
  const { data } = await db().from("bookings").select("id,ref,status,payment_status,check_in,check_out,total_minor,properties(name,city)").eq("user_id", p.id).order("created_at", { ascending: false }).limit(50);
  return (<div className="wrap max-w-3xl py-8"><h1 className="text-3xl">My bookings</h1>
    <div className="mt-4 space-y-3">{(data || []).map((b: any) => <Link key={b.id} href={`/bookings/${b.id}`} className="card block p-4 hover:shadow-md"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{b.properties?.name} <span className="font-normal text-muted">· {b.properties?.city}</span></p><span className={`chip ${b.status === "confirmed" ? "chip-ok" : ""}`}>{BOOKING_STATUS[b.status] || b.status}</span></div><p className="mt-1 text-sm text-muted">{b.ref} · {dayFmt(b.check_in)} → {dayFmt(b.check_out)} · {rupee(b.total_minor)} · {PAY_STATUS[b.payment_status] || b.payment_status}</p></Link>)}
      {!data?.length && <div className="card p-6"><p className="font-bold">No bookings yet.</p><Link href="/stays" className="btn btn-primary mt-3">Find a stay</Link></div>}</div></div>);
}
