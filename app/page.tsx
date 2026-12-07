import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import StayCard from "@/components/StayCard";
import Slot from "@/components/Slot";
import LinkCard from "@/components/LinkCard";
import { db } from "@/lib/db";
import { KINDS } from "@/lib/kinds";
import { DESTINATIONS, FEATURED_INDIA, FEATURED_WORLD, destBySlug } from "@/lib/destinations";
import { ensureStarterGuides } from "@/lib/guides";
export const revalidate = 120;
async function load() {
  await ensureStarterGuides();
  const args = { p_q: null, p_country: null, p_in: null, p_out: null, p_adults: 2, p_children: 0, p_rooms: 1, p_type: null, p_max_total: null, p_meal: null, p_free_cancel: null, p_limit: 8, p_offset: 0 };
  try {
    const [a, c, g, art] = await Promise.all([db().rpc("search", { ...args, p_sort: "rating" }), db().from("partner_links").select("id,kind").eq("active", true), db().from("partner_links").select("*").eq("kind", "gear").eq("active", true).order("sort").limit(3), db().from("articles").select("slug,title,excerpt").eq("status", "published").eq("category", "destination-guides").order("slug").limit(6)]);
    const kinds = new Set((c.data || []).map((x: any) => x.kind)); return { stays: a.data || [], kinds, gear: g.data || [], arts: art.data || [] };
  } catch { return { stays: [], kinds: new Set<string>(), gear: [], arts: [] }; }
}
export default async function Home() {
  const { stays, kinds, gear, arts } = await load();
  const tile = (slug: string) => { const d = destBySlug(slug)!; return (<Link key={slug} href={`/destinations/${slug}`} className="group relative block overflow-hidden rounded-2xl"><Slot file={d.img || "none.jpg"} label={d.name} className="aspect-[3/4] w-full transition duration-500 group-hover:scale-105" /><span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 font-display text-xl font-semibold text-white">{d.name}<span className="block text-xs font-normal text-white/80">{d.country}</span></span></Link>); };
  const cats = KINDS.filter((k) => k.key === "stay" || kinds.has(k.key));
  return (<>
    <section className="bg-soft"><div className="wrap grid items-center gap-8 py-10 lg:grid-cols-2 lg:py-16">
      <div><p className="kicker">India and the world · honest prices</p><div className="gold-line mt-3" />
        <h1 className="mt-4 text-4xl sm:text-6xl">Stay like royalty. Pay like a local.</h1>
        <p className="mt-4 max-w-lg text-lg text-muted">Heritage hotels, resorts, villas and warm homestays from Jaipur to Paris. The price you see includes taxes, with no hidden fees, and every trip service in one place.</p></div>
      <Slot file="hero.jpg" label="A luxury heritage hotel courtyard at golden hour" className="aspect-[4/3] w-full rounded-[1.75rem] shadow-xl" />
    </div>
    <div className="wrap -mb-16 pb-0"><SearchBox big /></div></section>
    <section className="wrap mt-28"><div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">{cats.map((k) => <Link key={k.key} href={k.key === "stay" ? "/stays" : k.key === "gear" ? "/shop" : `/explore/${k.key}`} className="card flex shrink-0 items-center gap-2 px-4 py-3 hover:shadow-md"><span className="text-2xl" aria-hidden>{k.icon}</span><span className="font-semibold">{k.label}</span></Link>)}<Link href="/destinations" className="card flex shrink-0 items-center gap-2 px-4 py-3 hover:shadow-md"><span className="text-2xl" aria-hidden>🗺️</span><span className="font-semibold">Destinations</span></Link><Link href="/guides" className="card flex shrink-0 items-center gap-2 px-4 py-3 hover:shadow-md"><span className="text-2xl" aria-hidden>📖</span><span className="font-semibold">Guides</span></Link></div></section>
    <section className="wrap mt-10"><div className="grid gap-4 sm:grid-cols-2">
      {[["Luxury for less", "Hotels, resorts and villas with real comfort, priced fairly.", "/stays?type=resort", "tile-luxury.jpg", "A luxury resort pool at sunset"], ["Smart stays", "Homestays, guesthouses and hostels run by local hosts.", "/stays?type=homestay", "tile-budget.jpg", "A cosy homestay room with warm light"]].map(([t, b, h, f, l]) => <Link key={t} href={h} className="card group relative block overflow-hidden"><Slot file={f} label={l} className="aspect-[16/9] w-full transition duration-500 group-hover:scale-105" /><div className="p-5"><h2 className="text-2xl">{t}</h2><p className="mt-1 text-muted">{b}</p><span className="mt-3 inline-block font-bold text-brand-dark">Explore →</span></div></Link>)}</div></section>
    <section className="wrap mt-14"><div className="flex items-end justify-between"><div><p className="kicker">Home and heritage</p><h2 className="mt-1 text-3xl">Incredible India</h2></div><Link href="/destinations" className="text-sm font-bold text-brand-dark">All destinations</Link></div><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{FEATURED_INDIA.map(tile)}</div></section>
    <section className="wrap mt-14"><div><p className="kicker">Beyond borders</p><h2 className="mt-1 text-3xl">Around the world</h2></div><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{FEATURED_WORLD.map(tile)}</div></section>
    {stays.length > 0 && <section className="wrap mt-14"><div className="flex items-end justify-between"><div><p className="kicker">Handpicked</p><h2 className="mt-1 text-3xl">Featured stays</h2></div><Link href="/stays" className="text-sm font-bold text-brand-dark">See all</Link></div><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stays.map((s: any) => <StayCard key={s.property_id} s={s} />)}</div></section>}
    {stays.length === 0 && <section className="wrap mt-14"><div className="card flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-display text-2xl font-semibold">Our first verified hosts are joining.</p><p className="mt-1 text-sm text-muted">We list only properties we have approved. Meanwhile compare stays on trusted sites from any destination page, or list your own property free.</p></div><div className="flex gap-2"><Link href="/destinations" className="btn btn-dark">Browse destinations</Link><Link href="/partner/apply" className="btn btn-primary">List your property</Link></div></div></section>}
    {arts.length > 0 && <section className="wrap mt-14"><div className="flex items-end justify-between"><div><p className="kicker">Plan with confidence</p><h2 className="mt-1 text-3xl">Travel guides</h2></div><Link href="/guides" className="text-sm font-bold text-brand-dark">All guides</Link></div><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{arts.map((a: any) => <Link key={a.slug} href={`/guides/${a.slug}`} className="card block p-5 hover:shadow-md"><p className="font-display text-xl font-semibold">{a.title}</p><p className="mt-2 text-sm text-muted">{a.excerpt}</p></Link>)}</div></section>}
    {gear.length > 0 && <section className="wrap mt-14"><div className="flex items-end justify-between"><div><p className="kicker">Pack smart</p><h2 className="mt-1 text-3xl">Travel gear</h2></div><Link href="/shop" className="text-sm font-bold text-brand-dark">Shop all</Link></div><div className="mt-4 grid gap-4 sm:grid-cols-3">{gear.map((l: any) => <LinkCard key={l.id} l={l} />)}</div></section>}
    <section className="wrap mt-14 grid gap-4 sm:grid-cols-3">{[["Total price first", "Every price includes taxes. The total is shown before you enter your details."], ["Fair to hosts, fair to you", "Hosts keep more of each booking, so rooms cost less. No convenience fee for guests."], ["Real reviews only", "Only guests who stayed can review. We never publish invented reviews or ratings."]].map(([t, b]) => <div key={t} className="card p-6"><div className="gold-line" /><h3 className="mt-3 text-xl">{t}</h3><p className="mt-2 text-sm text-muted">{b}</p></div>)}</section>
    <section className="wrap mt-14"><div className="relative overflow-hidden rounded-3xl bg-navy text-white"><Slot file="host.jpg" label="A welcoming host greeting guests" className="absolute inset-0 opacity-30" /><div className="relative flex flex-col gap-4 p-8 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-3xl">Own a hotel, villa or homestay?</h2><p className="mt-2 max-w-xl text-white/80">Free to list. 6% only when you get a booking. Pro plan from ₹499 a month for a verified badge and insights.</p></div><Link href="/partner" className="btn btn-primary shrink-0">How it works</Link></div></div></section>
  </>);
}
