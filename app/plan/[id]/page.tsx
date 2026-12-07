import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { rupee } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import { SITE_URL } from "@/lib/env";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import { updateTrip, addItem, setItemStatus, deleteItem, toggleShare, deleteTrip } from "../actions";
export const metadata = { title: "Trip", robots: { index: false } };
export const dynamic = "force-dynamic";
const MSG: Record<string, string> = { title: "Name needs 2+ characters.", dates: "Check the dates (end cannot be before start).", item: "Could not add or change that item.", rate: "Too many changes. Try again later.", limit: "Limit reached." };
const KIND: Record<string, string> = { stay: "Stay", experience: "Experience", transport: "Transport", note: "Note" }, STATUS = ["planned", "pending", "confirmed", "cancelled", "failed"];
export default async function Trip({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams, p = await requireUser(`/plan/${id}`); if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: t } = await db().from("trips").select("*").eq("id", id).eq("user_id", p.id).maybeSingle(); if (!t) notFound();
  const q = (sp.q || "").replace(/[%,()*\\]/g, " ").trim().slice(0, 60);
  const [{ data: items }, { data: found }] = await Promise.all([db().from("trip_items").select("*").eq("trip_id", id).order("sort").order("created_at"),
    q.length >= 2 ? db().from("properties").select("id,name,city,state").eq("status", "published").or(`name.ilike.%${q}%,city.ilike.%${q}%`).limit(8) : Promise.resolve({ data: [] })]);
  const total = (items || []).filter((i: any) => i.status !== "cancelled" && i.status !== "failed").reduce((a: number, i: any) => a + (i.est_cost_minor || 0), 0), over = t.budget_minor && total > t.budget_minor;
  const share = t.share_token ? `${SITE_URL}/plan/shared/${t.share_token}` : "";
  const F = ({ l, children }: { l: string; children: React.ReactNode }) => <div><label className="label">{l}</label>{children}</div>;
  return (<div className="wrap max-w-2xl py-6"><p className="text-sm"><Link href="/plan" className="underline">Trips</Link></p><h1 className="mt-1 text-2xl">{t.title}</h1>
    <p className="notice notice-warn mt-3">Each item is booked and paid separately, so one cancelling does not cancel the others.</p>
    <div className="mt-3"><Flash err={sp.e ? MSG[sp.e] : undefined} ok={sp.ok} /></div>
    <div className="card mt-3 p-4"><p className="text-sm text-muted">Estimated total (excluding cancelled or failed items)</p><p className="text-2xl font-extrabold">{rupee(total)}</p>{t.budget_minor ? <p className={`text-sm ${over ? "font-bold text-bad" : "text-muted"}`}>{over ? `Over budget by ${rupee(total - t.budget_minor)}` : `${rupee(t.budget_minor - total)} left of ${rupee(t.budget_minor)}`}</p> : <p className="text-sm text-muted">Set a budget below to compare.</p>}<p className="mt-1 text-xs text-muted">Estimates are your own figures. Real prices are shown at booking.</p></div>
    <h2 className="mt-6 text-xl">Items</h2>
    <div className="mt-2 space-y-3">{(items || []).map((i: any) => <div key={i.id} className="card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{i.property_id ? <Link href={`/stays?q=${encodeURIComponent(i.title)}`} className="underline">{i.title}</Link> : i.title}</p><span className="chip">{KIND[i.kind]}</span></div>
      <p className="text-sm text-muted">{i.day ? dayFmt(i.day) + " · " : ""}{i.est_cost_minor ? "Est. " + rupee(i.est_cost_minor) : "No estimate"}{i.notes ? ` · ${i.notes}` : ""}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2"><form action={setItemStatus} className="flex items-center gap-2"><input type="hidden" name="trip" value={id} /><input type="hidden" name="item" value={i.id} /><select name="status" defaultValue={i.status} aria-label="Status" className="input !w-auto !py-1.5 text-sm">{STATUS.map((s) => <option key={s}>{s}</option>)}</select><Submit className="btn btn-line btn-sm" pending="...">Set</Submit></form>
        <form action={deleteItem}><input type="hidden" name="trip" value={id} /><input type="hidden" name="item" value={i.id} /><Submit className="btn btn-line btn-sm" pending="...">Remove</Submit></form></div></div>)}
      {!items?.length && <p className="card p-4 text-sm text-muted">No items yet.</p>}</div>
    <h2 className="mt-6 text-xl">Add a stay</h2>
    <form className="card mt-2 flex flex-wrap items-end gap-2 p-4" method="get"><div className="min-w-0 flex-1"><label className="label" htmlFor="q">Search stays by name or city</label><input id="q" name="q" defaultValue={q} className="input" /></div><button className="btn btn-dark">Search</button></form>
    {q.length >= 2 && <div className="mt-2 space-y-2">{(found || []).map((s: any) => <form key={s.id} action={addItem} className="card flex flex-wrap items-end gap-2 p-3"><input type="hidden" name="trip" value={id} /><input type="hidden" name="property" value={s.id} /><input type="hidden" name="kind" value="stay" /><input type="hidden" name="title" value={s.name} /><div className="min-w-0 flex-1"><p className="font-bold">{s.name}</p><p className="text-sm text-muted">{s.city}{s.state ? `, ${s.state}` : ""}</p></div><input name="cost" type="number" min="0" step="1" placeholder="Est. ₹" aria-label="Estimated cost in rupees" className="input !w-28" /><Submit className="btn btn-primary btn-sm" pending="...">Add</Submit></form>)}{!found?.length && <p className="text-sm text-muted">No published stays match.</p>}</div>}
    <h2 className="mt-6 text-xl">Add something else</h2>
    <form action={addItem} className="card mt-2 space-y-3 p-4"><input type="hidden" name="trip" value={id} />
      <F l="Type"><select name="kind" className="input"><option value="experience">Experience</option><option value="transport">Transport</option><option value="stay">Stay (not on Kivora)</option><option value="note">Note</option></select></F>
      <F l="What"><input name="title" required minLength={2} maxLength={140} className="input" /></F><F l="Date (optional)"><input type="date" name="day" className="input" /></F><F l="Estimated cost in ₹ (optional)"><input name="cost" type="number" min="0" step="1" className="input" /></F><F l="Notes (optional)"><input name="notes" maxLength={300} className="input" /></F><Submit pending="Adding...">Add item</Submit></form>
    <h2 className="mt-6 text-xl">Trip details</h2>
    <form action={updateTrip} className="card mt-2 space-y-3 p-4"><input type="hidden" name="trip" value={id} />
      <F l="Name"><input name="title" required maxLength={100} defaultValue={t.title} className="input" /></F><F l="Destination"><input name="destination" maxLength={100} defaultValue={t.destination || ""} className="input" /></F>
      <div className="grid grid-cols-2 gap-3"><F l="Starts"><input type="date" name="starts" defaultValue={t.starts || ""} className="input" /></F><F l="Ends"><input type="date" name="ends" defaultValue={t.ends || ""} className="input" /></F></div>
      <div className="grid grid-cols-2 gap-3"><F l="Travellers"><input type="number" name="travellers" min="1" max="50" defaultValue={t.travellers} className="input" /></F><F l="Budget (₹)"><input type="number" name="budget" min="0" step="1" defaultValue={t.budget_minor ? t.budget_minor / 100 : ""} className="input" /></F></div><Submit pending="Saving...">Save details</Submit></form>
    <h2 className="mt-6 text-xl">Share</h2>
    <div className="card mt-2 space-y-2 p-4"><p className="text-sm text-muted">Anyone with the link can view titles, dates and estimates. It shows no personal data. Turn it off at any time.</p>{share && <p className="break-all rounded-lg bg-soft p-2 text-sm">{share}</p>}
      <form action={toggleShare}><input type="hidden" name="trip" value={id} /><Submit className="btn btn-line btn-sm" pending="...">{share ? "Turn sharing off" : "Create share link"}</Submit></form></div>
    <form action={deleteTrip} className="mt-8"><input type="hidden" name="trip" value={id} /><Submit className="btn btn-line btn-sm" pending="Deleting...">Delete this trip</Submit><p className="mt-1 text-xs text-muted">This removes the plan only. It does not cancel any booking.</p></form>
  </div>);
}
