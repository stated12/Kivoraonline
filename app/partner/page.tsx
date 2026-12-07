import Link from "next/link";
import { db } from "@/lib/db";
import { getProfile, mySuppliers } from "@/lib/session";
import { rupee } from "@/lib/travel";
export const metadata = { title: "List your property with Kivora Travel", description: "Free to list. Pay commission only when you get a booking." };
export default async function Partner() {
  const p = await getProfile(), member = p ? (await mySuppliers(p.id)).length > 0 : false;
  const [{ data: s }, { data: c }] = await Promise.all([db().from("settings").select("value").eq("key", "pro_price_minor").maybeSingle(), db().from("commission_rules").select("percent").is("supplier_id", null).is("country", null).is("kind", null).eq("active", true).order("created_at", { ascending: false }).limit(1).maybeSingle()]);
  const pro = Number(s?.value?.["1"]) || 0, pct = c?.percent != null ? Number(c.percent) : 6;
  const cta = member ? <Link href="/partner/portal" className="btn btn-primary">Open host portal</Link> : <Link href="/partner/apply" className="btn btn-primary">Apply to list your property</Link>;
  const steps = ["Apply with your business details", "Upload your documents", "We review and approve your account", "Add your property, photos and details", "Set rooms, rates and availability", "Go live once the property is approved"];
  return (<div className="wrap max-w-3xl py-10"><p className="kicker">For hosts</p><h1 className="text-4xl">List your homestay, hostel or guesthouse</h1>
    <p className="mt-3 text-muted">Reach budget travellers across India. Listing is free. You pay a commission only when you get a booking.</p><div className="mt-5">{cta}</div>
    <div className="mt-8 grid gap-3 sm:grid-cols-2"><div className="card p-4"><p className="font-bold">Free to list</p><p className="mt-1 text-sm text-muted">No joining fee and no monthly fee. Add as many rooms and rates as you need.</p></div>
      <div className="card p-4"><p className="font-bold">{pct}% commission on bookings only</p><p className="mt-1 text-sm text-muted">Charged on completed bookings. Nothing if nobody books. Your account may have its own agreed rate; it is shown in your agreement.</p></div></div>
    {pro > 0 && <div className="card mt-3 p-4"><p className="font-bold">Optional Pro plan, from {rupee(pro)}/month</p><p className="mt-1 text-sm text-muted">Pro is optional and does not change your commission. It is available after your account is approved. Longer plans cost less per month.</p></div>}
    <h2 className="mt-8 text-2xl">How it works</h2><ol className="mt-3 space-y-2">{steps.map((t, i) => <li key={i} className="card flex items-center gap-3 p-3 text-sm"><span className="chip chip-ok">{i + 1}</span>{t}</li>)}</ol>
    <p className="mt-6 text-sm text-muted">Guests pay through Razorpay. Payouts are made after check-out, minus commission. Approval depends on your documents; we do not promise a listing or bookings.</p><div className="mt-5">{cta}</div></div>);
}
