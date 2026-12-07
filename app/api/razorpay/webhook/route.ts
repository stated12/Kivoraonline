import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/razorpay";
/** Razorpay webhook. Verifies the signature on the raw body, records each event id once, and applies payment.captured the same way the browser return path does (the database makes both idempotent). */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) return NextResponse.json({ ok: false }, { status: 400 });
  let ev: any; try { ev = JSON.parse(raw); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const eid = req.headers.get("x-razorpay-event-id") || ""; if (!eid) return NextResponse.json({ ok: true, ignored: true });
  const { error: dup } = await db().from("webhook_events").insert({ id: eid, kind: String(ev.event || "").slice(0, 60) });
  if (dup) return NextResponse.json({ ok: true, replay: true });
  try {
    const pay = ev?.payload?.payment?.entity;
    if (["payment.captured", "order.paid"].includes(ev.event) && pay?.order_id && pay?.id) {
      const { data: bk } = await db().from("bookings").select("id").eq("rzp_order_id", pay.order_id).maybeSingle();
      if (bk) await db().rpc("booking_paid", { p_booking: bk.id, p_order: pay.order_id, p_payment: pay.id, p_amount: Number(pay.amount) });
      else await db().rpc("plan_paid", { p_order: pay.order_id, p_payment: pay.id, p_amount: Number(pay.amount) });
    } else if (ev.event === "refund.processed") {
      const rf = ev?.payload?.refund?.entity; const rid = rf?.notes?.refund; if (rid && /^[0-9a-f-]{36}$/i.test(rid)) await db().rpc("booking_refund_done", { p_refund: rid, p_rzp: rf.id });
    }
  } catch (e: any) { console.error("[webhook]", e?.message); await db().from("webhook_events").delete().eq("id", eid); return NextResponse.json({ ok: false }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
