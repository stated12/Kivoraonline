import Link from "next/link";
import Slot from "@/components/Slot";
import { DESTINATIONS } from "@/lib/destinations";
export const metadata = { title: "Destinations in India and around the world", description: "Guides, stays and travel services for 50 popular destinations in India and worldwide." };
export default function Destinations() {
  const sec = (title: string, r: "India" | "World") => (<section className="mt-8"><h2 className="text-3xl">{title}</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{DESTINATIONS.filter((d) => d.region === r).map((d) => <Link key={d.slug} href={`/destinations/${d.slug}`} className="group relative block overflow-hidden rounded-2xl"><Slot file={d.img || "none.jpg"} label={d.name} className="aspect-[4/5] w-full transition duration-500 group-hover:scale-105" /><span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 font-display text-xl font-semibold text-white">{d.name}<span className="block text-xs font-normal text-white/80">{d.country}</span></span></Link>)}</div></section>);
  return (<div className="wrap py-8"><p className="kicker">Go anywhere</p><h1 className="mt-1 text-4xl">Destinations</h1>{sec("Incredible India", "India")}{sec("Around the world", "World")}</div>);
}
