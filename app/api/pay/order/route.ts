import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getProfile, mySuppliers } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { createRzpOrder, rzpConfigured, rzpKeyId } from "@/lib/razorpay";
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
/** Creates (or reuses) the Razorpay order for a booking or a host Pro plan. The amount is read from our database, never from the browser. */
export async function POST(req: Request) {
  const me = await getProfile(); if (!me) return bad("Please sign in.", 401);
  if (!(await allow("payorder", 20, 3600, me.id))) return bad("Too many attempts. Please wait a few minutes.", 429);
  if (!rzpConfigured()) return bad("Payments are not switched on yet. Please try again later.", 503);
  const b: any = await req.json().catch(() => ({}));
  if (b.kind === "plan") {
    const months = Number(b.months); const { data: s } = await db().from("settings").select("value").eq("key", "pro_price_minor").maybeSingle();
    const price = Number(s?.value?.[String(months)]); if (![1, 3, 12].includes(months) || !price) return bad("Choose a plan length.");
    const sup = (await mySuppliers(me.id))[0]; const { data: m } = sup ? await db().from("supplier_members").select("role").eq("supplier_id", sup.id).eq("user_id", me.id).maybeSingle() : { data: null };
    if (!sup || sup.status !== "approved" || !["owner", "manager"].includes(m?.role)) return bad("Only an approved host account can buy a plan.", 403);
    try {
      const { data: row } = await db().from("plan_orders").insert({ supplier_id: sup.id, months, amount_minor: price, created_by: me.id }).select("id").single();
      const o = await createRzpOrder(price, "plan-" + String(row.id).slice(0, 8), { kind: "plan", plan_order: row.id });
      await db().from("plan_orders").update({ rzp_order_id: o.id }).eq("id", row.id);
      return NextResponse.json({ orderId: o.id, amount: o.amount, currency: o.currency, keyId: rzpKeyId(), description: `Kivora Travel Pro host plan, ${months} month${months > 1 ? "s" : ""}`, prefill: { email: me.email } });
    } catch (e: any) { console.error("[plan order]", e?.message); return bad("Could not start the payment.", 502); }
  }
  const id = String(b.booking || ""); if (!/^[0-9a-f-]{36}$/i.test(id)) return bad("Booking not found.", 404);
  const { data: bk } = await db().from("bookings").select("id,ref,user_id,status,payment_status,total_minor,hold_expires_at,rzp_order_id,guest_name,guest_email,guest_phone").eq("id", id).maybeSingle();
  if (!bk || bk.user_id !== me.id) return bad("Booking not found.", 404);
  if (bk.status !== "pending_payment" || bk.payment_status !== "unpaid") return bad("This booking is not waiting for payment.");
  if (bk.hold_expires_at && new Date(bk.hold_expires_at) < new Date()) return bad("The hold on this room expired. Please search again.");
  try {
    let orderId = bk.rzp_order_id as string | null, amount = Number(bk.total_minor);
    if (!orderId) { const o = await createRzpOrder(amount, String(bk.ref), { kind: "booking", booking: bk.id }); orderId = o.id; await db().from("bookings").update({ rzp_order_id: orderId }).eq("id", bk.id); }
    return NextResponse.json({ orderId, amount, currency: "INR", keyId: rzpKeyId(), description: `Stay booking ${bk.ref}`, prefill: { name: bk.guest_name, email: bk.guest_email, contact: bk.guest_phone || undefined } });
  } catch (e: any) { console.error("[pay order]", e?.message); return bad("Could not start the payment.", 502); }
}
