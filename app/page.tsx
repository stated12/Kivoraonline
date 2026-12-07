import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import StayCard from "@/components/StayCard";
import { db } from "@/lib/db";
export const revalidate = 120;
async function load() {
  try {
    const { data } = await db().rpc("search", { p_q: null, p_country: null, p_in: null, p_out: null, p_adults: 2, p_children: 0, p_rooms: 1, p_type: null, p_max_total: null, p_meal: null, p_free_cancel: null, p_sort: "price", p_limit: 8, p_offset: 0 });
    const { data: links } = await db().from("partner_links").select("id,kind,label,note,is_affiliate").eq("active", true).order("sort").limit(12);
    return { stays: data || [], links: links || [] };
  } catch { return { stays: [], links: [] }; }
}
export default async function Home() {
  const { stays, links } = await load();
  return (<>
    <section className="bg-navy text-white"><div className="wrap py-10 sm:py-14">
      <p className="kicker !text-amber">Budget travel, made honest</p>
      <h1 className="mt-2 max-w-2xl text-3xl sm:text-5xl">Affordable stays across India. The price you see is the price you pay.</h1>
      <p className="mt-3 max-w-xl text-white/80">Homestays, hostels and guesthouses from local hosts. Taxes included, no hidden fees, and cancellation terms shown before you pay.</p>
      <div className="mt-6 text-ink"><SearchBox big /></div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">{[["Under ₹1,000", 100000], ["Under ₹1,500", 150000], ["Under ₹2,500", 250000]].map(([l, v]) => <Link key={l as string} href={`/stays?max=${v}`} className="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">{l}</Link>)}<Link href="/stays?free=1" className="rounded-full border border-white/30 px-3 py-1 hover:bg-white/10">Free cancellation</Link></div>
    </div></section>
    <section className="wrap mt-10"><div className="flex items-end justify-between"><h2 className="text-2xl">Lowest prices right now</h2><Link href="/stays" className="text-sm font-bold text-brand-dark">See all</Link></div>
      {stays.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stays.map((s: any) => <StayCard key={s.property_id} s={s} />)}</div>
        : <div className="card mt-4 p-6"><p className="font-bold">Our first verified hosts are joining now.</p><p className="mt-1 text-sm text-muted">We only list properties we have approved. Own a homestay, hostel or guesthouse? List it free and keep more of every booking.</p><Link href="/partner/apply" className="btn btn-primary mt-4">List your property</Link></div>}</section>
    <section className="wrap mt-12"><h2 className="text-2xl">Trains, buses, flights and more</h2><p className="mt-1 text-sm text-muted">Tickets for these are sold by the operators and partners below. You book on their site; we say so each time.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{links.map((l: any) => <a key={l.id} href={`/go/${l.id}`} rel="nofollow sponsored noopener" className="card block p-4 hover:shadow-md"><span className="chip">{l.kind}</span><p className="mt-2 font-bold">{l.label}</p><p className="mt-1 text-sm text-muted">{l.note || "Opens the partner site in this tab."}</p>{l.is_affiliate && <p className="mt-2 text-xs text-muted">Partner link. We may earn a commission at no extra cost to you.</p>}</a>)}</div></section>
    <section className="wrap mt-12 grid gap-4 sm:grid-cols-3">{[["Total price first", "Every price includes taxes. The total is shown before you enter your details."], ["Local hosts, lower fees", "Hosts keep more of each booking, so rooms stay affordable. No convenience fee for you."], ["Real reviews only", "Only guests who stayed can review. We never publish invented reviews or ratings."]].map(([t, b]) => <div key={t} className="card p-5"><h3>{t}</h3><p className="mt-2 text-sm text-muted">{b}</p></div>)}</section>
    <section className="wrap mt-12"><div className="card flex flex-col gap-3 bg-soft p-6 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-xl">Own a homestay, hostel or guesthouse?</h2><p className="mt-1 text-sm text-muted">Free to list. 6% only when you get a booking. Pro plan from ₹499/month for a badge and insights.</p></div><Link href="/partner" className="btn btn-dark">How it works</Link></div></section>
  </>);
}
