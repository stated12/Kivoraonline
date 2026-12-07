import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSupplier, myProperty } from "@/lib/session";
import { rupee, todayIST, addDays } from "@/lib/travel";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import PartnerNav from "@/components/PartnerNav";
import { saveRates } from "../../../actions";
export const metadata = { title: "Rates and availability", robots: { index: false } };
const ERR: Record<string, string> = { plan: "Choose a rate plan.", dates: "Choose valid dates. Start cannot be in the past and end cannot be before start.", range: "Maximum 366 days at a time.", values: "Check the price (rupees) and room count.", failed: "Could not save. Please try again." };
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default async function Rates({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string; rp?: string }> }) {
  const { id } = await params, sp = await searchParams; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sup } = await requireSupplier(`/partner/properties/${id}/rates`), p = await myProperty(sup.id, id); if (!p) notFound();
  const { data: rooms } = await db().from("room_types").select("id,name,units").eq("property_id", id).order("created_at");
  const { data: plans } = (rooms || []).length ? await db().from("rate_plans").select("id,name,room_type_id").in("room_type_id", rooms.map((r: any) => r.id)).order("created_at") : { data: [] };
  const opts = (plans || []).map((x: any) => ({ ...x, room: (rooms || []).find((r: any) => r.id === x.room_type_id) })), cur = opts.find((o: any) => o.id === sp.rp) || opts[0], t = todayIST(), end = addDays(t, 29);
  let rows: any[] = [];
  if (cur) { const [{ data: rt }, { data: iv }] = await Promise.all([db().from("rates").select("*").eq("rate_plan_id", cur.id).gte("day", t).lte("day", end), db().from("inventory").select("*").eq("room_type_id", cur.room_type_id).gte("day", t).lte("day", end)]);
    rows = Array.from({ length: 30 }, (_, i) => { const d = addDays(t, i); return { d, r: (rt || []).find((x: any) => x.day === d), v: (iv || []).find((x: any) => x.day === d) }; }); }
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Properties" /><p className="text-sm text-muted"><Link href={`/partner/properties/${id}`} className="underline">{p.name}</Link></p><h1 className="text-3xl">Rates and availability</h1>
    <div className="mt-3"><Flash err={sp.e ? ERR[sp.e] || "Something went wrong." : undefined} ok={sp.ok} /></div>
    {!cur ? <p className="card mt-4 p-4 text-sm text-muted">Add a room and a rate plan first on the <Link className="underline" href={`/partner/properties/${id}`}>property page</Link>.</p> : <>
    <form method="get" className="mt-4 flex gap-2"><select name="rp" defaultValue={cur.id} className="input" aria-label="Rate plan">{opts.map((o: any) => <option key={o.id} value={o.id}>{o.room?.name} - {o.name}</option>)}</select><button type="submit" className="btn btn-line btn-sm">View</button></form>
    <form action={saveRates} className="card mt-4 space-y-3 p-4"><input type="hidden" name="id" value={id} /><p className="font-bold">Set prices for a date range</p>
      <div><label className="label" htmlFor="plan">Room and plan</label><select id="plan" name="plan" defaultValue={cur.id} className="input">{opts.map((o: any) => <option key={o.id} value={o.id}>{o.room?.name} - {o.name}</option>)}</select></div>
      <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="start">From</label><input id="start" name="start" type="date" min={t} defaultValue={t} className="input" required /></div><div><label className="label" htmlFor="end">To (inclusive)</label><input id="end" name="end" type="date" min={t} defaultValue={end} className="input" required /></div></div>
      <fieldset><legend className="label">Days of week (none ticked = all days)</legend><div className="flex flex-wrap gap-3 text-sm">{WD.map((w, i) => <label key={w} className="flex items-center gap-1"><input type="checkbox" name="wd" value={i} />{w}</label>)}</div></fieldset>
      <div className="grid grid-cols-3 gap-3"><div><label className="label" htmlFor="price">Price per night (₹)</label><input id="price" name="price" type="number" step="0.01" min="0" inputMode="decimal" className="input" /></div><div><label className="label" htmlFor="min">Min stay</label><input id="min" name="min_stay" type="number" min="1" max="30" defaultValue="1" className="input" /></div><div><label className="label" htmlFor="total">Rooms for sale</label><input id="total" name="total" type="number" min="0" max="500" defaultValue={cur.room?.units} className="input" /></div></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="closed" />Closed (not bookable on these days)</label>
      <p className="text-xs text-muted">Leave price empty to keep existing prices (only allowed when closing). Rooms for sale never goes below rooms already booked. Prices are before tax; guests see tax added. Up to 366 days at a time.</p><Submit pending="Saving...">Save rates</Submit></form>
    <h2 className="mt-6 text-xl">Next 30 days</h2><div className="mt-2 space-y-2">{rows.map(({ d, r, v }) => <div key={d} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span className="font-semibold">{new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })}</span>
      <span>{r ? (r.closed ? <span className="chip chip-warn">Closed</span> : rupee(r.price_minor)) : <span className="text-muted">No rate</span>}{r && r.min_stay > 1 ? ` · min ${r.min_stay} nights` : ""}</span><span className="text-muted">{v ? `${v.booked} booked of ${v.total}` : "No inventory"}</span></div>)}</div></>}</div>);
}
