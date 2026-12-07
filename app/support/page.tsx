import Link from "next/link";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/session";
import { dayFmt } from "@/lib/format";
export const metadata = { title: "Help and support", description: "Answers about booking, payment, cancellation and refunds on Kivora." };
export const dynamic = "force-dynamic";
const FAQ: [string, string][] = [
  ["How does booking work?", "You book a stay directly with the property through Kivora. Some properties confirm instantly; others are requests that the property accepts or declines, usually within 24 hours. You are only charged once the booking is confirmed or the hold is paid, as shown at checkout."],
  ["What does the price include?", "The total shown includes taxes. We show the full amount before you pay. If a property adds any local charge at the door, it must say so on its page."],
  ["How do I pay?", "Payments are processed by Razorpay (UPI, cards, net banking and wallets as enabled). We do not see or store your card details."],
  ["How do I cancel?", "Open the booking in My bookings and use Cancel. The refund depends on the cancellation policy shown on the property page when you booked."],
  ["When will I get a refund?", "Refunds go to the original payment method. After a refund is started, banks usually take 5 to 7 working days to show it. If the property declines your request or the hold expires, you are refunded in full."],
  ["A property is not as described or I feel unsafe", "Contact us from the booking with the details and photos if you can. Safety issues are looked at first."]];
export default async function Support() {
  const p = await getProfile().catch(() => null);
  const { data } = p ? await db().from("support_tickets").select("id,subject,status,updated_at").eq("user_id", p.id).order("updated_at", { ascending: false }).limit(30) : { data: [] };
  return (<div className="wrap max-w-3xl py-8"><h1 className="text-3xl">Help and support</h1>
    <div className="mt-4 space-y-2">{FAQ.map(([q, a]) => <details key={q} className="card p-4"><summary className="cursor-pointer font-bold">{q}</summary><p className="mt-2 text-sm text-muted">{a}</p></details>)}</div>
    <p className="mt-3 text-xs text-muted">See also the <Link href="/policies/cancellation" className="underline">cancellation policy</Link>. Our policies are drafts under legal review.</p>
    <div className="mt-8 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl">Your tickets</h2><Link href="/support/new" className="btn btn-primary btn-sm">New ticket</Link></div>
    {!p ? <p className="card mt-3 p-4 text-sm"><Link href="/login?next=/support" className="underline">Sign in</Link> to contact us and see your tickets.</p> : <div className="mt-3 space-y-2">{(data || []).map((t: any) => <Link key={t.id} href={`/support/${t.id}`} className="card block p-4"><p className="font-bold">{t.subject}</p><p className="text-sm text-muted"><span className="chip mr-2">{t.status}</span>Updated {dayFmt(t.updated_at)}</p></Link>)}{!data?.length && <p className="card p-4 text-sm text-muted">No tickets yet.</p>}</div>}
  </div>);
}
