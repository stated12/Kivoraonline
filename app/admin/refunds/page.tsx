import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { rupee } from "@/lib/travel";
import { dateFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { retryRefund, processAllRefunds } from "../actions";
import { errMsg } from "../msg";
export const metadata = { title: "Refunds", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Refunds({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/refunds", "ops_admin", "support_agent", "finance_admin"), sp = await searchParams;
  const { data } = await db().from("refunds").select("id,booking_id,amount_minor,status,attempts,last_error,created_at,reason,bookings(ref,guest_email)").in("status", ["pending", "failed"]).order("created_at").limit(100);
  const pend = (data || []).filter((r: any) => r.status === "pending").length;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Refunds</h1><div className="mt-2"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <p className="mt-2 text-sm text-muted">Pending refunds are also retried automatically (up to 8 attempts). A failed refund needs a look: the error below comes from the payment provider.</p>
    {pend > 0 && <form action={processAllRefunds} className="mt-3"><Submit className="btn btn-dark" pending="Processing...">Process all pending ({pend})</Submit></form>}
    <div className="mt-4 space-y-3">{(data || []).map((r: any) => <div key={r.id} className="card p-4 text-sm"><p className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">{rupee(r.amount_minor)} <span className={`chip ml-1 ${r.status === "failed" ? "chip-bad" : "chip-warn"}`}>{r.status}</span></span><Link className="underline" href={"/admin/bookings/" + r.booking_id}>Booking {r.bookings?.ref}</Link></p>
      <p className="text-muted">{r.bookings?.guest_email} · queued {dateFmt(r.created_at, "Asia/Kolkata")} · attempts {r.attempts}</p>{r.reason && <p className="text-muted">Reason: {r.reason}</p>}{r.last_error && <p className="mt-1 text-red-700">Last error: {r.last_error}</p>}
      <form action={retryRefund} className="mt-2"><input type="hidden" name="id" value={r.id} /><Submit className="btn btn-primary btn-sm" pending="Sending...">Process now</Submit></form></div>)}
      {!data?.length && <p className="card p-4 text-sm text-muted">No pending or failed refunds.</p>}</div></div></>);
}
