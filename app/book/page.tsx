import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { rupee, isDay, nightsBetween, policyName, policyText } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { createBooking } from "./actions";
export const metadata = { title: "Review and book", robots: { index: false } };
const uuid = (s?: string) => (s && /^[0-9a-f-]{36}$/i.test(s) ? s : "");
export default async function Book({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, room = uuid(sp.room), plan = uuid(sp.plan), ci = sp.in || "", co = sp.out || "";
  const adults = Math.min(Math.max(parseInt(sp.adults || "2") || 2, 1), 12), children = Math.min(Math.max(parseInt(sp.children || "0") || 0, 0), 8), rooms = Math.min(Math.max(parseInt(sp.rooms || "1") || 1, 1), 5);
  if (!room || !plan || !isDay(ci) || !isDay(co)) redirect("/stays");
  const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString();
  const p = await requireUser("/book?" + qs);
  const { data: q } = await db().rpc("quote", { p_room: room, p_plan: plan, p_in: ci, p_out: co, p_rooms: rooms, p_adults: adults, p_children: children });
  const { data: pr } = q?.ok ? await db().from("properties").select("slug,name,city,status,checkin_time,checkout_time,booking_mode,cancel_policy").eq("id", q.property_id).maybeSingle() : { data: null };
  if (!q?.ok || !pr || pr.status !== "published") return (<div className="wrap py-10"><p className="notice notice-bad">This room is no longer available for these dates.</p><Link href="/stays" className="btn btn-primary mt-4">Search again</Link></div>);
  const changed = sp.expected && String(q.total_minor) !== sp.expected;
  const idem = crypto.randomUUID();
  const cp = q.cancel_policy || pr.cancel_policy;
  return (<div className="wrap max-w-3xl py-8"><h1 className="text-3xl">Review and book</h1>
    <Flash err={sp.e ? ({ price_changed: "The price changed while you were booking. Please review the new total below.", not_available: "Sorry, these dates were just taken.", guest_required: "Enter your name and email.", rate: "Too many attempts. Please wait a few minutes.", agree: "Please accept the booking terms.", failed: "We could not create the booking. Please try again." } as Record<string, string>)[sp.e] || "Something went wrong." : undefined} />
    {changed && <p className="notice notice-warn mt-3">The price is now {rupee(q.total_minor)}. Check the total before you continue.</p>}
    <div className="card mt-4 p-4"><p className="font-display text-lg font-bold">{pr.name}</p><p className="text-sm text-muted">{pr.city} · {q.room_name} · {q.plan_name}</p>
      <p className="mt-2 text-sm">{dayFmt(ci)} → {dayFmt(co)} · {q.nights_n} night{q.nights_n > 1 ? "s" : ""} · {rooms} room{rooms > 1 ? "s" : ""} · {adults} adult{adults > 1 ? "s" : ""}{children > 0 ? ` · ${children} child${children > 1 ? "ren" : ""}` : ""}</p>
      <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt>Room charges</dt><dd>{rupee(q.subtotal_minor)}</dd></div><div className="flex justify-between"><dt>Taxes ({q.tax_percent}%)</dt><dd>{rupee(q.tax_minor)}</dd></div>{q.fee_minor > 0 && <div className="flex justify-between"><dt>Service fee</dt><dd>{rupee(q.fee_minor)}</dd></div>}<div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold"><dt>Total to pay</dt><dd>{rupee(q.total_minor)}</dd></div></dl>
      <p className="mt-3 rounded-lg bg-soft p-2 text-sm"><b>{policyName(cp)}.</b> {policyText(cp)}</p>
      {pr.booking_mode === "request" && <p className="mt-2 text-sm text-muted">This host confirms each request. You pay now; if they decline or do not reply in time you get a full refund.</p>}</div>
    <form action={createBooking} className="card mt-4 grid gap-3 p-4">
      {[["room", room], ["plan", plan], ["in", ci], ["out", co], ["adults", adults], ["children", children], ["rooms", rooms], ["expected", q.total_minor], ["idem", idem], ["slug", pr.slug]].map(([k, v]) => <input key={k as string} type="hidden" name={k as string} value={String(v)} />)}
      <div><label className="label" htmlFor="name">Guest name</label><input id="name" name="name" required defaultValue={p.full_name || ""} className="input" maxLength={80} autoComplete="name" /></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required defaultValue={p.email} className="input" autoComplete="email" /></div><div><label className="label" htmlFor="phone">Phone (with country code)</label><input id="phone" name="phone" defaultValue={p.phone || ""} placeholder="+91 98765 43210" className="input" autoComplete="tel" /></div></div>
      <div><label className="label" htmlFor="req">Special requests (optional, not guaranteed)</label><textarea id="req" name="req" className="input" maxLength={500} /></div>
      <label className="flex gap-2 text-sm"><input type="checkbox" name="agree" required className="mt-1" /><span>I accept the <Link href="/policies/terms" className="underline" target="_blank">terms</Link> and the <Link href="/policies/cancellation" className="underline" target="_blank">cancellation and refund policy</Link> shown above.</span></label>
      <Submit pending="Creating your booking...">Continue to payment · {rupee(q.total_minor)}</Submit></form></div>);
}
