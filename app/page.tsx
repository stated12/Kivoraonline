import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import StayCard from "@/components/StayCard";
import Slot from "@/components/Slot";
import { db } from "@/lib/db";
export const revalidate = 120;
const DEST: [string, string][] = [["Goa", "dest-goa.jpg"], ["Jaipur", "dest-jaipur.jpg"], ["Udaipur", "dest-udaipur.jpg"], ["Kerala", "dest-kerala.jpg"], ["Manali", "dest-manali.jpg"], ["Rishikesh", "dest-rishikesh.jpg"]];
async function load() {
  const args = { p_q: null, p_country: null, p_in: null, p_out: null, p_adults: 2, p_children: 0, p_rooms: 1, p_type: null, p_max_total: null, p_meal: null, p_free_cancel: null, p_limit: 8, p_offset: 0 };
  try {
    const [a, b, c] = await Promise.all([db().rpc("search", { ...args, p_sort: "rating", p_type: "resort" }), db().rpc("search", { ...args, p_sort: "price" }), db().from("partner_links").select("id,kind,label,note,is_affiliate").eq("active", true).order("sort").limit(12)]);
    const ids = new Set<string>(); const rows = [...(a.data || []), ...(b.data || [])].filter((r: any) => (ids.has(r.property_id) ? false : (ids.add(r.property_id), true))).slice(0, 8);
    return { stays: rows, links: c.data || [] };
  } catch { return { stays: [], links: [] }; }
}
export default async function Home() {
  const { stays, links } = await load();
  return (<>
    <section className="bg-soft"><div className="wrap grid items-center gap-8 py-10 lg:grid-cols-2 lg:py-16">
      <div><p className="kicker">Luxury stays · honest prices</p><div className="gold-line mt-3" />
        <h1 className="mt-4 text-4xl sm:text-6xl">Stay like royalty. Pay like a local.</h1>
        <p className="mt-4 max-w-lg text-lg text-muted">Palace-style hotels, resorts and villas, and warm homestays, at rates that respect your wallet. The price you see already includes taxes, with no hidden fees.</p></div>
      <Slot file="hero.jpg" label="A luxury heritage hotel courtyard at golden hour" className="aspect-[4/3] w-full rounded-[1.75rem] shadow-xl" />
    </div>
    <div className="wrap -mb-16 pb-0"><SearchBox big /></div></section>
    <section className="wrap mt-28"><div className="grid gap-4 sm:grid-cols-2">
      {[["Luxury for less", "Hotels, resorts and villas with real comfort, priced fairly.", "/stays?type=resort", "tile-luxury.jpg", "A luxury resort pool at sunset"], ["Smart stays", "Homestays, guesthouses and hostels run by local hosts.", "/stays?type=homestay", "tile-budget.jpg", "A cosy homestay room with warm light"]].map(([t, b, h, f, l]) => <Link key={t} href={h} className="card group relative block overflow-hidden"><Slot file={f} label={l} className="aspect-[16/9] w-full transition duration-500 group-hover:scale-105" /><div className="p-5"><h2 className="text-2xl">{t}</h2><p className="mt-1 text-muted">{b}</p><span className="mt-3 inline-block font-bold text-brand-dark">Explore →</span></div></Link>)}</div>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">{[["Under ₹1,500", 150000], ["Under ₹3,000", 300000], ["Under ₹6,000", 600000]].map(([l, v]) => <Link key={l as string} href={`/stays?max=${v}`} className="chip">{l}</Link>)}<Link href="/stays?free=1" className="chip">Free cancellation</Link></div></section>
    <section className="wrap mt-14"><p className="kicker">Where to next</p><h2 className="mt-1 text-3xl">Popular destinations</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{DEST.map(([n, f]) => <Link key={n} href={`/stays?q=${n}`} className="group relative block overflow-hidden rounded-2xl"><Slot file={f} label={n} className="aspect-[3/4] w-full transition duration-500 group-hover:scale-105" /><span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 font-display text-xl font-semibold text-white">{n}</span></Link>)}</div></section>
    <section className="wrap mt-14"><div className="flex items-end justify-between"><div><p className="kicker">Handpicked</p><h2 className="mt-1 text-3xl">Featured stays</h2></div><Link href="/stays" className="text-sm font-bold text-brand-dark">See all</Link></div>
      {stays.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stays.map((s: any) => <StayCard key={s.property_id} s={s} />)}</div>
        : <div className="card mt-4 p-6"><p className="font-bold">Our first verified hosts are joining now.</p><p className="mt-1 text-sm text-muted">We list only properties we have approved. Own a hotel, resort, villa or homestay? List it free and keep more of every booking.</p><Link href="/partner/apply" className="btn btn-primary mt-4">List your property</Link></div>}</section>
    {links.length > 0 && <section className="wrap mt-14"><h2 className="text-3xl">Trains, buses, flights and more</h2><p className="mt-1 text-sm text-muted">Tickets for these are sold by the operators and partners below. You book on their site, and we say so each time.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{links.map((l: any) => <a key={l.id} href={`/go/${l.id}`} rel="nofollow sponsored noopener" className="card block p-4 hover:shadow-md"><span className="chip">{l.kind}</span><p className="mt-2 font-bold">{l.label}</p><p className="mt-1 text-sm text-muted">{l.note || "Opens the partner site."}</p>{l.is_affiliate && <p className="mt-2 text-xs text-muted">Partner link. We may earn a commission at no extra cost to you.</p>}</a>)}</div></section>}
    <section className="wrap mt-14 grid gap-4 sm:grid-cols-3">{[["Total price first", "Every price includes taxes. The total is shown before you enter your details."], ["Fair to hosts, fair to you", "Hosts keep more of each booking, so rooms cost less. No convenience fee for guests."], ["Real reviews only", "Only guests who stayed can review. We never publish invented reviews or ratings."]].map(([t, b]) => <div key={t} className="card p-6"><div className="gold-line" /><h3 className="mt-3 text-xl">{t}</h3><p className="mt-2 text-sm text-muted">{b}</p></div>)}</section>
    <section className="wrap mt-14"><div className="relative overflow-hidden rounded-3xl bg-navy text-white"><Slot file="host.jpg" label="A welcoming host greeting guests" className="absolute inset-0 opacity-30" /><div className="relative flex flex-col gap-4 p-8 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-3xl">Own a hotel, villa or homestay?</h2><p className="mt-2 max-w-xl text-white/80">Free to list. 6% only when you get a booking. Pro plan from ₹499 a month for a verified badge and insights.</p></div><Link href="/partner" className="btn btn-primary shrink-0">How it works</Link></div></div></section>
  </>);
}
