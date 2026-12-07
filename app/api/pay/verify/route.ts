import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/session";
import { fetchRzpPayment, verifyCheckoutSignature } from "@/lib/razorpay";
import { notify, notifySupplier } from "@/lib/notify";
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
/** Browser return path. Checks the signature, then asks Razorpay itself that the payment is captured for the exact amount. The webhook does the same independently, and the database applies each payment once. */
export async function POST(req: Request) {
  const me = await getProfile(); if (!me) return bad("Please sign in.", 401);
  const b: any = await req.json().catch(() => ({})); const orderId = String(b.orderId || ""), paymentId = String(b.paymentId || ""), sig = String(b.signature || "");
  if (!orderId || !paymentId || !verifyCheckoutSignature(orderId, paymentId, sig)) return bad("Payment could not be verified.");
  const pay = await fetchRzpPayment(paymentId);
  if (!pay || pay.order_id !== orderId || !["captured", "authorized"].includes(pay.status)) return bad("We are still confirming your payment. Refresh in a minute; you will not be charged twice.", 202);
  const { data: bk } = await db().from("bookings").select("id,ref,user_id,supplier_id,total_minor,property_id").eq("rzp_order_id", orderId).maybeSingle();
  if (bk) {
    if (bk.user_id !== me.id) return bad("Booking not found.", 404);
    const { data, error } = await db().rpc("booking_paid", { p_booking: bk.id, p_order: orderId, p_payment: paymentId, p_amount: Number(pay.amount) });
    if (error || !data?.ok) { console.error("[booking_paid]", error?.message, data); return bad("We received your payment and are checking it. It will show in My bookings shortly."); }
    if (!data.replay) { await notify(me.id, { title: `Payment received for ${bk.ref}`, body: data.status === "confirmed" ? "Your stay is confirmed." : "Waiting for the host to confirm. You get a full refund if they decline.", href: `/bookings/${bk.id}`, email: true }); if (data.status !== "refund_queued") await notifySupplier(bk.supplier_id, { title: `New booking ${bk.ref}`, href: "/partner/bookings", email: true }); }
    return NextResponse.json({ ok: true, status: data.status });
  }
  const { data, error } = await db().rpc("plan_paid", { p_order: orderId, p_payment: paymentId, p_amount: Number(pay.amount) });
  if (error || !data?.ok) return bad("We received your payment and are checking it.");
  return NextResponse.json({ ok: true });
}
