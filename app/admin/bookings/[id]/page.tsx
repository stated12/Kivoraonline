import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, can } from "@/lib/session";
import { BOOKING_STATUS, PAY_STATUS, policyName, rupee } from "@/lib/travel";
import { dateFmt, dayFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { adminCancel, retryRefund, bookingNote } from "../../actions";
import { errMsg } from "../../msg";
export const metadata = { title: "Booking", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Booking({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await requireStaff("/admin/bookings/" + id, "ops_admin", "support_agent");
  const { data: b } = await db().from("bookings").select("*,properties(name,slug),room_types(name),rate_plans(name),suppliers(name)").eq("id", id).maybeSingle(); if (!b) notFound();
  const money = can(p, "ops_admin", "finance_admin", "support_agent");
  const [{ data: ev }, { data: rf }, { data: pay }] = await Promise.all([db().from("booking_events").select("*").eq("booking_id", id).order("id", { ascending: false }).limit(50), db().from("refunds").select("*").eq("booking_id", id).order("created_at", { ascending: false }), money ? db().from("payments").select("id,status,amount_minor,rzp_payment_id,created_at").eq("booking_id", id).order("created_at") : Promise.resolve({ data: [] })]);
  const row = (k: string, v: any) => v ? <div className="flex justify-between gap-3 py-1 text-sm"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold break-words">{v}</dd></div> : null;
  const cancellable = ["pending_payment", "awaiting_supplier", "confirmed"].includes(b.status);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><Link href="/admin/bookings" className="text-sm underline">All bookings</Link><h1 className="mt-1 text-3xl">Booking {b.ref}</h1>
    <div className="mt-2"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className="card mt-3 p-4"><p className="flex flex-wrap gap-2"><span className="chip">{BOOKING_STATUS[b.status]}</span><span className="chip">{PAY_STATUS[b.payment_status]}</span></p>
      <dl className="mt-2 divide-y divide-line">{row("Property", b.properties?.name)}{row("Supplier", <Link className="underline" href={"/admin/suppliers/" + b.supplier_id}>{b.suppliers?.name}</Link>)}{row("Room / plan", `${b.room_types?.name} · ${b.rate_plans?.name}`)}{row("Stay", `${dayFmt(b.check_in)} to ${dayFmt(b.check_out)} · ${b.rooms} room(s) · ${b.adults} adult(s)${b.children ? `, ${b.children} child(ren)` : ""}`)}{row("Guest", `${b.guest_name} · ${b.guest_email}${b.guest_phone ? " · " + b.guest_phone : ""}`)}{row("Requests", b.special_requests)}{row("Cancellation policy", policyName(b.cancel_policy))}{row("Booking mode", b.booking_mode)}
        {row("Subtotal", rupee(b.subtotal_minor))}{row("Taxes", rupee(b.tax_minor))}{b.fee_minor > 0 && row("Fees", rupee(b.fee_minor))}{row("Total", rupee(b.total_minor))}{b.refunded_minor > 0 && row("Refunded", rupee(b.refunded_minor))}{row("Created", dateFmt(b.created_at, "Asia/Kolkata"))}{row("Cancelled", b.cancelled_by ? `by ${b.cancelled_by}${b.cancel_reason ? ": " + b.cancel_reason : ""}` : "")}</dl></div>
    {money && <><h2 className="mt-5 text-xl">Payments</h2><div className="mt-2 space-y-2">{(pay || []).map((x: any) => <p key={x.id} className="card p-3 text-sm">{rupee(x.amount_minor)} · {x.status} · {dateFmt(x.created_at, "Asia/Kolkata")}{x.rzp_payment_id && <span className="block break-all text-xs text-muted">{x.rzp_payment_id}</span>}</p>)}{!pay?.length && <p className="card p-3 text-sm text-muted">No payments.</p>}</div></>}
    <h2 className="mt-5 text-xl">Refunds</h2><div className="mt-2 space-y-2">{(rf || []).map((r: any) => <div key={r.id} className="card p-3 text-sm"><p className="flex flex-wrap items-center justify-between gap-2"><span>{rupee(r.amount_minor)} <span className={`chip ml-1 ${r.status === "done" ? "chip-ok" : r.status === "failed" ? "chip-bad" : "chip-warn"}`}>{r.status}</span> <span className="text-muted">attempts {r.attempts}</span></span>{r.status !== "done" && <form action={retryRefund}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={"/admin/bookings/" + id} /><Submit className="btn btn-dark btn-sm" pending="Sending...">Retry refund</Submit></form>}</p>{r.last_error && <p className="mt-1 text-red-700">{r.last_error}</p>}</div>)}{!rf?.length && <p className="card p-3 text-sm text-muted">No refunds.</p>}</div>
    {cancellable && <form action={adminCancel} className="card mt-5 grid gap-2 p-4"><input type="hidden" name="id" value={b.id} /><h2 className="text-xl">Cancel this booking</h2><p className="text-sm text-muted">Cancels as admin using the booking's cancellation policy, then tries to send any refund. The guest and the supplier are notified with your reason.</p><label className="label" htmlFor="r">Reason (the guest will see it)</label><textarea id="r" name="reason" required minLength={3} maxLength={300} className="input" /><Submit className="btn btn-dark" pending="Cancelling...">Cancel booking</Submit></form>}
    <h2 className="mt-5 text-xl">History</h2><ul className="mt-2 space-y-1 text-sm">{(ev || []).map((e: any) => <li key={e.id} className="card p-3"><span className="font-semibold">{e.kind.replace(/_/g, " ")}</span> <span className="text-muted">· {e.actor || "system"} · {dateFmt(e.created_at, "Asia/Kolkata")}</span>{e.note && <span className="block">{e.note}</span>}</li>)}</ul>
    <form action={bookingNote} className="card mt-3 grid gap-2 p-4"><input type="hidden" name="id" value={b.id} /><label className="label" htmlFor="nt">Internal note (not shown to the guest)</label><textarea id="nt" name="note" required minLength={3} maxLength={500} className="input" /><Submit className="btn btn-line" pending="Saving...">Add note</Submit></form></div></>);
}
