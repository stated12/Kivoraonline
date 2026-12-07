import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { rupee, BOOKING_STATUS, PAY_STATUS, policyName, policyText, todayIST } from "@/lib/travel";
import { dayFmt, dateFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import PayButton from "@/components/PayButton";
import AutoRefresh from "@/components/AutoRefresh";
import { cancelBooking, submitReview } from "../actions";
export const metadata = { title: "Booking", robots: { index: false } };
const MSG: Record<string, string> = { rate: "Too many attempts. Please wait.", no_cancel: "This booking can no longer be cancelled here.", failed: "Something went wrong. Please try again.", reviewed: "You already reviewed this stay.", review: "Reviews open after check-out for paid stays." };
export default async function Booking({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await requireUser("/bookings/" + id);
  const { data: b } = await db().from("bookings").select("*, properties(name,slug,city,address,phone,checkin_time,checkout_time), room_types(name), rate_plans(name)").eq("id", id).eq("user_id", p.id).maybeSingle(); if (!b) notFound();
  const [{ data: ev }, { data: rv }] = await Promise.all([db().from("booking_events").select("kind,note,created_at").eq("booking_id", id).order("created_at"), db().from("reviews").select("id").eq("booking_id", id).maybeSingle()]);
  const holdOk = b.hold_expires_at && new Date(b.hold_expires_at) > new Date(), canPay = b.status === "pending_payment" && b.payment_status === "unpaid" && holdOk;
  const canCancel = ["pending_payment", "awaiting_supplier", "confirmed"].includes(b.status), canReview = b.payment_status !== "unpaid" && ["confirmed", "completed"].includes(b.status) && b.check_out < todayIST() && !rv;
  return (<div className="wrap max-w-3xl py-8">{b.status === "pending_payment" && b.payment_status !== "unpaid" && <AutoRefresh />}
    <p className="text-sm text-muted"><Link href="/bookings" className="underline">My bookings</Link></p><h1 className="mt-1 text-3xl">{b.properties?.name}</h1><p className="text-muted">Booking {b.ref}</p>
    <div className="mt-3 space-y-2"><Flash err={sp.e ? MSG[sp.e] : undefined} ok={sp.ok === "cancelled" ? "Booking cancelled. Any refund due is on its way to your original payment method (usually 5 to 7 working days)." : sp.ok === "reviewed" ? "Thanks for your review." : undefined} /></div>
    <div className="card mt-4 p-4"><div className="flex flex-wrap gap-2"><span className={`chip ${b.status === "confirmed" ? "chip-ok" : ""}`}>{BOOKING_STATUS[b.status] || b.status}</span><span className="chip">{PAY_STATUS[b.payment_status] || b.payment_status}</span></div>
      <p className="mt-3 text-sm">{b.room_types?.name} · {b.rate_plans?.name}</p><p className="text-sm">{dayFmt(b.check_in)} → {dayFmt(b.check_out)} · {b.rooms} room{b.rooms > 1 ? "s" : ""} · {b.adults} guest{b.adults > 1 ? "s" : ""}</p>
      <p className="mt-1 text-sm text-muted">{b.properties?.address ? b.properties.address + ", " : ""}{b.properties?.city}{b.properties?.phone ? ` · ${b.properties.phone}` : ""}</p>
      <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt>Room charges</dt><dd>{rupee(b.subtotal_minor)}</dd></div><div className="flex justify-between"><dt>Taxes</dt><dd>{rupee(b.tax_minor)}</dd></div>{b.fee_minor > 0 && <div className="flex justify-between"><dt>Service fee</dt><dd>{rupee(b.fee_minor)}</dd></div>}<div className="flex justify-between border-t border-line pt-2 font-extrabold"><dt>Total</dt><dd>{rupee(b.total_minor)}</dd></div>{b.refunded_minor > 0 && <div className="flex justify-between text-ok"><dt>Refunded</dt><dd>{rupee(b.refunded_minor)}</dd></div>}</dl>
      <p className="mt-3 rounded-lg bg-soft p-2 text-sm"><b>{policyName(b.cancel_policy)}.</b> {policyText(b.cancel_policy)}</p></div>
    {canPay && <div className="card mt-4 p-4"><p className="mb-1 font-bold">Pay to secure your room</p><p className="mb-3 text-sm text-muted">Room held until {dateFmt(b.hold_expires_at, "Asia/Kolkata")} IST. Payments are processed by Razorpay; we never see your card details.</p><PayButton body={{ booking: b.id }} label={`Pay ${rupee(b.total_minor)}`} done={`/bookings/${b.id}`} /></div>}
    {b.status === "pending_payment" && !canPay && b.payment_status === "unpaid" && <p className="notice notice-warn mt-4">The hold on this room has expired. <Link className="underline" href={`/stays/${b.properties?.slug}`}>Search again</Link>.</p>}
    {b.status === "awaiting_supplier" && <p className="notice notice-warn mt-4">Waiting for the host to confirm. If they decline or do not reply by {dateFmt(b.supplier_deadline, "Asia/Kolkata")} IST you get a full refund.</p>}
    <h2 className="mt-6 text-xl">History</h2><ul className="mt-2 space-y-1 text-sm">{(ev || []).map((e: any, i: number) => <li key={i} className="text-muted"><span className="font-semibold text-ink">{e.kind.replace(/_/g, " ")}</span> · {dateFmt(e.created_at, "Asia/Kolkata")}</li>)}</ul>
    {canCancel && <form action={cancelBooking} className="card mt-6 grid gap-2 p-4"><input type="hidden" name="id" value={b.id} /><p className="font-bold">Cancel this booking</p><p className="text-sm text-muted">What you get back depends on the cancellation policy above.</p><input name="reason" className="input" placeholder="Reason (optional)" maxLength={200} /><Submit className="btn btn-line" pending="Cancelling...">Cancel booking</Submit></form>}
    {canReview && <form action={submitReview} className="card mt-6 grid gap-2 p-4"><input type="hidden" name="id" value={b.id} /><p className="font-bold">How was your stay?</p><select name="rating" className="input" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}</select><input name="title" className="input" placeholder="Headline" maxLength={100} /><textarea name="body" className="input" placeholder="What should other travellers know?" maxLength={1500} /><Submit>Post review</Submit></form>}
    <p className="mt-6 text-sm"><Link className="underline" href={`/support/new?booking=${b.id}`}>Need help with this booking?</Link></p></div>);
}
