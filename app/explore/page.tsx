import Link from "next/link";
import { db } from "@/lib/db";
import { KINDS } from "@/lib/kinds";
export const metadata = { title: "Everything for your trip", description: "Stays, flights, trains, buses, cars, airport transfers, parking, insurance, eSIM, visas and travel gear in one place." };
export const revalidate = 300;
export default async function Explore() {
  const { data } = await db().from("partner_links").select("kind").eq("active", true); const n: Record<string, number> = {}; for (const r of data || []) n[r.kind] = (n[r.kind] || 0) + 1;
  const show = KINDS.filter((k) => k.key === "stay" || n[k.key]);
  return (<div className="wrap py-8"><p className="kicker">One place for the whole trip</p><h1 className="mt-1 text-4xl">Everything for your trip</h1><p className="mt-2 max-w-2xl text-muted">Book stays with us. For the rest we point you to trusted providers, always labelled, so you can plan everything from one place.</p>
    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{show.map((k) => <Link key={k.key} href={k.key === "stay" ? "/stays" : k.key === "gear" ? "/shop" : `/explore/${k.key}`} className="card block p-5 hover:shadow-md"><span className="text-3xl" aria-hidden>{k.icon}</span><p className="mt-2 font-display text-xl font-semibold">{k.label}</p><p className="mt-1 text-sm text-muted">{k.blurb}</p></Link>)}
      <Link href="/destinations" className="card block p-5 hover:shadow-md"><span className="text-3xl" aria-hidden>🗺️</span><p className="mt-2 font-display text-xl font-semibold">Destinations</p><p className="mt-1 text-sm text-muted">50 places in India and around the world.</p></Link>
      <Link href="/guides" className="card block p-5 hover:shadow-md"><span className="text-3xl" aria-hidden>📖</span><p className="mt-2 font-display text-xl font-semibold">Travel guides</p><p className="mt-1 text-sm text-muted">When to go, where to stay, what to do.</p></Link>
      <Link href="/plan" className="card block p-5 hover:shadow-md"><span className="text-3xl" aria-hidden>🧭</span><p className="mt-2 font-display text-xl font-semibold">Trip planner</p><p className="mt-1 text-sm text-muted">Keep every booking in one trip.</p></Link></div></div>);
}
