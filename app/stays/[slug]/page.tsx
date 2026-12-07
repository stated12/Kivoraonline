import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/session";
import { mediaUrl } from "@/lib/media";
import { rupee, isDay, nightsBetween, todayIST, addDays, PROPERTY_TYPES, MEALS, policyName, policyText } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import { toggleSave } from "../actions";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };
async function getProp(slug: string) { const { data } = await db().from("properties").select("*").eq("slug", slug).eq("status", "published").maybeSingle(); return data; }
export async function generateMetadata({ params }: P): Promise<Metadata> { const pr = await getProp((await params).slug); return pr ? { title: `${pr.name}, ${pr.city}`, description: (pr.description || "").slice(0, 150) } : { title: "Stay not found" }; }
export default async function Property({ params, searchParams }: P) {
  const { slug } = await params, sp = await searchParams, pr = await getProp(slug); if (!pr) notFound();
  const ci = sp.in && isDay(sp.in) ? sp.in : "", co = sp.out && isDay(sp.out) ? sp.out : "";
  const dated = !!(ci && co && nightsBetween(ci, co) >= 1 && nightsBetween(ci, co) <= 30), adults = Math.min(Math.max(parseInt(sp.adults || "2") || 2, 1), 12), rooms = Math.min(Math.max(parseInt(sp.rooms || "1") || 1, 1), 5);
  const [{ data: media }, { data: rts }, { data: revs }, { data: sup }, me] = await Promise.all([
    db().from("property_media").select("path,alt,caption").eq("property_id", pr.id).eq("rights_confirmed", true).order("sort").limit(12),
    db().from("room_types").select("*, rate_plans(*)").eq("property_id", pr.id).eq("active", true).order("created_at"),
    db().from("reviews").select("rating,title,body,created_at,supplier_reply").eq("property_id", pr.id).eq("status", "visible").order("created_at", { ascending: false }).limit(10),
    db().from("suppliers").select("plan,plan_until").eq("id", pr.supplier_id).maybeSingle(), getProfile().catch(() => null)]);
  const quotes: Record<string, any> = {};
  if (dated) for (const r of rts || []) for (const pl of (r.rate_plans || []).filter((x: any) => x.active)) { const { data: q } = await db().rpc("quote", { p_room: r.id, p_plan: pl.id, p_in: ci, p_out: co, p_rooms: rooms, p_adults: adults, p_children: 0 }); quotes[pl.id] = q; }
  const saved = me ? !!(await db().from("saved_items").select("property_id").eq("user_id", me.id).eq("property_id", pr.id).maybeSingle()).data : false;
  const avg = revs?.length ? revs.reduce((a: number, r: any) => a + r.rating, 0) / revs.length : 0;
  const pro = sup?.plan === "pro" && sup?.plan_until && sup.plan_until >= todayIST(), t = todayIST();
  const type = PROPERTY_TYPES.find((x) => x[0] === pr.type)?.[1];
  return (<div className="wrap py-6">
    <p className="text-sm text-muted"><Link href="/stays" className="underline">Stays</Link> / {pr.city}</p>
    <div className="mt-2 flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap gap-1.5"><span className="chip">{type}</span>{pro && <span className="chip chip-ok">Verified Pro host</span>}{pr.direct_deal && <span className="chip chip-ok">Direct deal</span>}</div><h1 className="mt-2 text-3xl">{pr.name}</h1><p className="text-muted">{pr.address ? pr.address + ", " : ""}{pr.city}{pr.state ? `, ${pr.state}` : ""}</p></div>
      <form action={toggleSave}><input type="hidden" name="property" value={pr.id} /><input type="hidden" name="slug" value={slug} /><button className="btn btn-line btn-sm">{saved ? "♥ Saved" : "♡ Save"}</button></form></div>
    <div className="mt-4 grid gap-2 sm:grid-cols-3">{(media || []).slice(0, 3).map((m: any, i: number) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={m.path} src={mediaUrl(m.path)} alt={m.alt || pr.name} className={`w-full rounded-xl object-cover ${i === 0 ? "aspect-[4/3] sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:h-full" : "aspect-[4/3]"}`} />)}{!media?.length && <div className="card flex aspect-[4/3] items-center justify-center text-sm text-muted sm:col-span-3">Photos coming soon</div>}</div>
    <div className="mt-6 grid gap-6 lg:grid-cols-3"><div className="lg:col-span-2">
      <form className="card grid gap-3 p-4 sm:grid-cols-5"><div><label className="label" htmlFor="in">Check-in</label><input id="in" type="date" name="in" min={t} defaultValue={ci} className="input" required /></div><div><label className="label" htmlFor="out">Check-out</label><input id="out" type="date" name="out" min={addDays(t, 1)} defaultValue={co} className="input" required /></div><div><label className="label" htmlFor="adults">Guests</label><select id="adults" name="adults" defaultValue={adults} className="input">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></div><div><label className="label" htmlFor="rooms">Rooms</label><select id="rooms" name="rooms" defaultValue={rooms} className="input">{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select></div><div className="flex items-end"><button className="btn btn-primary w-full">Check prices</button></div></form>
      <h2 className="mt-8 text-2xl">Rooms</h2>
      <div className="mt-3 space-y-4">{(rts || []).map((r: any) => (<div key={r.id} className="card p-4"><h3>{r.name}</h3><p className="text-sm text-muted">Up to {r.max_guests} guests{r.beds ? ` · ${r.beds}` : ""}{r.size_sqm ? ` · ${r.size_sqm} m²` : ""}</p>{r.description && <p className="mt-1 text-sm">{r.description}</p>}
        <div className="mt-3 divide-y divide-line">{(r.rate_plans || []).filter((x: any) => x.active).map((pl: any) => { const q = quotes[pl.id]; const cp = pl.cancel_policy || pr.cancel_policy; return (<div key={pl.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-bold">{pl.name}</p><p className="text-sm text-muted">{MEALS.find((m) => m[0] === pl.meal_plan)?.[1]} · {policyName(cp)}</p></div>
          {!dated ? <span className="text-sm text-muted">Pick dates to see the price</span> : q?.ok ? <div className="text-right"><p className="text-xl font-extrabold">{rupee(q.total_minor)}</p><p className="text-xs text-muted">{q.nights_n} night{q.nights_n > 1 ? "s" : ""}, {rooms} room{rooms > 1 ? "s" : ""}: {rupee(q.subtotal_minor)} + {rupee(q.tax_minor)} tax{q.fee_minor ? ` + ${rupee(q.fee_minor)} fee` : ""}</p><Link className="btn btn-primary btn-sm mt-2" href={`/book?room=${r.id}&plan=${pl.id}&in=${ci}&out=${co}&adults=${adults}&rooms=${rooms}&expected=${q.total_minor}`}>{pr.booking_mode === "request" ? "Request to book" : "Reserve"}</Link></div> : <span className="text-sm font-semibold text-bad">{({ not_available: "Sold out for these dates", occupancy: "Too many guests for this room", min_stay: `Minimum stay ${q?.min_stay || ""} nights`, bad_dates: "Choose valid dates", too_long: "Stays are limited to 30 nights", room_unavailable: "Not available" } as Record<string, string>)[q?.error] || "Not available for these dates"}</span>}</div>); })}</div></div>))}{!rts?.length && <p className="text-muted">Rooms will appear here once the host adds them.</p>}</div>
      {pr.description && <><h2 className="mt-8 text-2xl">About this place</h2><p className="mt-2 whitespace-pre-line leading-7 text-ink/80">{pr.description}</p></>}
      {pr.amenities?.length > 0 && <><h2 className="mt-8 text-2xl">Amenities</h2><div className="mt-2 flex flex-wrap gap-2">{pr.amenities.map((a: string) => <span key={a} className="chip">{a}</span>)}</div></>}
      <h2 className="mt-8 text-2xl">Reviews {revs?.length ? `(${revs.length}) · ★ ${avg.toFixed(1)}` : ""}</h2><p className="text-xs text-muted">Only guests who completed a paid stay can review.</p>
      <div className="mt-3 space-y-3">{(revs || []).map((r: any, i: number) => <div key={i} className="card p-4"><p className="font-bold">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} {r.title}</p><p className="mt-1 text-sm">{r.body}</p>{r.supplier_reply && <p className="mt-2 rounded-lg bg-soft p-2 text-sm"><b>Host reply:</b> {r.supplier_reply}</p>}</div>)}{!revs?.length && <p className="text-sm text-muted">No reviews yet.</p>}</div></div>
      <aside className="space-y-4"><div className="card p-4 text-sm"><h3 className="text-base">Good to know</h3><p className="mt-2">Check-in {String(pr.checkin_time || "14:00").slice(0, 5)} · Check-out {String(pr.checkout_time || "11:00").slice(0, 5)}</p><p className="mt-2"><b>{policyName(pr.cancel_policy)}:</b> {policyText(pr.cancel_policy)}</p>{pr.child_policy && <p className="mt-2"><b>Children:</b> {pr.child_policy}</p>}{pr.house_rules && <p className="mt-2"><b>House rules:</b> {pr.house_rules}</p>}{pr.direct_deal && <p className="mt-2 rounded-lg bg-ok-soft p-2 text-ok"><b>Direct deal:</b> {pr.direct_deal}{pr.direct_deal_terms ? ` (${pr.direct_deal_terms})` : ""}</p>}</div>
        {pr.lat && pr.lng && <a className="btn btn-line w-full" target="_blank" rel="noopener" href={`https://www.openstreetmap.org/?mlat=${pr.lat}&mlon=${pr.lng}#map=15/${pr.lat}/${pr.lng}`}>View on map</a>}</aside></div>
  </div>);
}
