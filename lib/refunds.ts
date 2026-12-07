import { db } from "./db";
import { refundRzpPayment, rzpConfigured } from "./razorpay";
/** Sends one queued refund to Razorpay and records it. Safe to retry: the database marks a refund done once, and a failure is stored with the reason for the admin to see. */
export async function processRefund(refundId: string): Promise<{ ok: boolean; error?: string }> {
  const { data: r } = await db().from("refunds").select("*").eq("id", refundId).maybeSingle();
  if (!r) return { ok: false, error: "Refund not found." }; if (r.status === "done") return { ok: true };
  if (!rzpConfigured()) return { ok: false, error: "Payments are not configured." };
  const { data: pay } = await db().from("payments").select("rzp_payment_id").eq("booking_id", r.booking_id).eq("status", "captured").order("created_at").limit(1).maybeSingle();
  if (!pay?.rzp_payment_id) { await db().from("refunds").update({ attempts: (r.attempts || 0) + 1, last_error: "No captured payment found" }).eq("id", r.id); return { ok: false, error: "No captured payment found." }; }
  const res = await refundRzpPayment(pay.rzp_payment_id, { refund: r.id, booking: r.booking_id }, Number(r.amount_minor));
  if (!res.ok) { await db().from("refunds").update({ attempts: (r.attempts || 0) + 1, last_error: res.error.slice(0, 300) }).eq("id", r.id); return { ok: false, error: res.error }; }
  const { error } = await db().rpc("booking_refund_done", { p_refund: r.id, p_rzp: res.id }); if (error) return { ok: false, error: error.message };
  return { ok: true };
}
export async function processPendingRefunds(limit = 20) {
  const { data } = await db().from("refunds").select("id").eq("status", "pending").lt("attempts", 8).order("created_at").limit(limit); let ok = 0, fail = 0;
  for (const r of data || []) (await processRefund(r.id)).ok ? ok++ : fail++; return { ok, fail };
}
