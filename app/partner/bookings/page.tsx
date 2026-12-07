import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/session";
import { rupee, BOOKING_STATUS, PAY_STATUS, policyName, todayIST } from "@/lib/travel";
import { dayFmt, dateFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import PartnerNav from "@/components/PartnerNav";
import { acceptBooking, declineBooking, hostCancel } from "../actions";
export const metadata = { title: "Bookings", robots: { index: false } };
const ERR: Record<string, string> = { nf: "Booking not found.", state: "This booking can no longer be changed.", reason: "Please give a short reason (at least 3 characters).", rate: "Too many attempts. Please wait." };
export default async function Bookings({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams, { sup } = await requireSupplier("/partner/bookings");
  const { data } = await db().from("bookings").select("*, properties(name), room_types(name), rate_plans(name)").eq("supplier_id", sup.id).not("status", "in", "(pending_payment,expired,failed)").order("check_in", { ascending: false }).limit(100);
  const all = data || [], t = todayIST(), todo = all.filter((b: any) => b.status === "awaiting_supplier"), rest = all.filter((b: any) => b.status !== "awaiting_supplier");
  const Card = (b: any) => <div key={b.id} className="card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{b.properties?.name} · {b.ref}</p><span className="flex gap-2"><span className={`chip ${b.status === "confirmed" ? "chip-ok" : ""}`}>{BOOKING_STATUS[b.status] || b.status}</span><span className="chip">{PAY_STATUS[b.payment_status] || b.payment_status}</span></span></div>
    <p className="mt-2 text-sm">{b.room_types?.name} · {b.rate_plans?.name}</p><p className="text-sm">{dayFmt(b.check_in)} → {dayFmt(b.check_out)} · {b.rooms} room{b.rooms > 1 ? "s" : ""} · {b.adults} adult{b.adults > 1 ? "s" : ""}{b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}</p>
    <p className="mt-1 text-sm text-muted">Guest: {b.guest_name}{b.status === "confirmed" && b.guest_phone ? ` · ${b.guest_phone}` : ""}</p>{b.special_requests && <p className="mt-1 text-sm text-muted">Request: {b.special_requests}</p>}
    <p className="mt-1 text-sm text-muted">Total paid by guest {rupee(b.total_minor)} · {policyName(b.cancel_policy)} policy</p>
    {b.status === "awaiting_supplier" && <div className="mt-3 space-y-3"><p className="text-sm font-semibold">Reply by {dateFmt(b.supplier_deadline, "Asia/Kolkata")} IST or the guest is refunded in full.</p>
      <form action={acceptBooking}><input type="hidden" name="id" value={b.id} /><Submit pending="Accepting...">Accept booking</Submit></form>
      <form action={declineBooking} className="grid gap-2"><input type="hidden" name="id" value={b.id} /><input name="reason" className="input" placeholder="Reason for declining" required minLength={3} maxLength={300} aria-label="Reason for declining" /><Submit pending="Declining...">Decline and refund guest</Submit></form></div>}
    {b.status === "confirmed" && b.check_in >= t && <form action={hostCancel} className="mt-3 grid gap-2"><input type="hidden" name="id" value={b.id} /><input name="reason" className="input" placeholder="Reason for cancelling (the guest is refunded in full)" required minLength={3} maxLength={300} aria-label="Reason for cancelling" /><Submit pending="Cancelling...">Cancel this booking</Submit></form>}
    {b.cancel_reason && <p className="mt-2 text-sm text-muted">Reason: {b.cancel_reason}</p>}</div>;
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Bookings" /><h1 className="text-3xl">Bookings</h1><div className="mt-3"><Flash err={sp.e ? ERR[sp.e] || "Something went wrong." : undefined} ok={sp.ok} /></div>
    {todo.length > 0 && <><h2 className="mt-5 text-xl">Waiting for your reply</h2><div className="mt-2 space-y-3">{todo.map(Card)}</div></>}
    <h2 className="mt-6 text-xl">All bookings</h2><div className="mt-2 space-y-3">{rest.map(Card)}{!all.length && <p className="card p-4 text-sm text-muted">No bookings yet.</p>}</div></div>);
}
