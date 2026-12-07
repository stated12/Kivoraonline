"use client";
import { useState } from "react";
declare global { interface Window { Razorpay?: any } }
const load = () => new Promise<boolean>((res) => { if (window.Razorpay) return res(true); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => res(true); s.onerror = () => res(false); document.body.appendChild(s); });
/** Opens Razorpay Checkout for a booking or a host plan order. The amount always comes from the server; the browser only relays ids. */
export default function PayButton({ body, label, done, auto = false }: { body: Record<string, string | number>; label: string; done: string; auto?: boolean }) {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function go() {
    setBusy(true); setMsg("");
    try {
      if (!(await load())) throw new Error("Could not load the payment window. Check your connection.");
      const r = await fetch("/api/pay/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const o = await r.json();
      if (!r.ok) throw new Error(o.error || "Could not start the payment.");
      const rz = new window.Razorpay({ key: o.keyId, amount: o.amount, currency: o.currency, name: "Kivora Travel", description: o.description, order_id: o.orderId, prefill: o.prefill, theme: { color: "#f58a07" },
        handler: async (resp: any) => { setMsg("Confirming your payment..."); const v = await fetch("/api/pay/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: resp.razorpay_order_id, paymentId: resp.razorpay_payment_id, signature: resp.razorpay_signature }) }); const j = await v.json().catch(() => ({})); if (v.ok && j.ok) window.location.href = done; else { setMsg(j.error || "We received your payment and are confirming it. Refresh in a minute; you will not be charged twice."); setBusy(false); } },
        modal: { ondismiss: () => { setBusy(false); setMsg("Payment window closed. Nothing was charged."); } } });
      rz.on("payment.failed", (e: any) => { setMsg(e?.error?.description || "Payment failed. You were not charged."); setBusy(false); }); rz.open();
    } catch (e: any) { setMsg(e.message || "Something went wrong."); setBusy(false); }
  }
  return (<div><button type="button" onClick={go} disabled={busy} className="btn btn-primary w-full">{busy ? "Please wait..." : label}</button>{msg && <p role="status" className="mt-2 text-sm font-semibold text-muted">{msg}</p>}</div>);
}
