import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import Slot from "@/components/Slot";
import LinkCard from "@/components/LinkCard";
import { destBySlug } from "@/lib/destinations";
import { ensureStarterGuides } from "@/lib/guides";
export const revalidate = 600;
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { const d = destBySlug((await params).slug); return d ? { title: `${d.name} travel: stays, guides and services`, description: d.blurb } : { title: "Destination" }; }
export default async function Destination({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, d = destBySlug(slug); if (!d) notFound();
  await ensureStarterGuides();
  const [{ data: arts }, { data: links }, { data: stays }] = await Promise.all([
    db().from("articles").select("slug,title,excerpt,category").eq("status", "published").contains("tags", [slug]).order("slug").limit(6),
    db().from("partner_links").select("*").eq("active", true).neq("kind", "gear").or(`destination.is.null,destination.eq.${slug}`).order("sort").limit(24),
    db().from("properties").select("id", { count: "exact", head: true }).eq("status", "published").ilike("city", `%${d.name.split(" ")[0]}%`)]);
  return (<div><Slot file={d.img || "none.jpg"} label={`${d.name} travel`} className="h-56 w-full sm:h-80" />
    <div className="wrap py-8"><p className="text-sm text-muted"><Link href="/destinations" className="underline">Destinations</Link> / {d.country}</p><h1 className="mt-1 text-4xl sm:text-5xl">{d.name}</h1><p className="mt-3 max-w-2xl text-lg text-muted">{d.blurb}</p><p className="mt-2 text-sm"><b>Best time to visit:</b> {d.best}</p>
      <div className="mt-5 flex flex-wrap gap-2"><Link href={`/stays?q=${encodeURIComponent(d.name)}`} className="btn btn-primary">Find stays in {d.name}</Link><Link href="/plan" className="btn btn-line">Plan this trip</Link></div>
      <h2 className="mt-10 text-3xl">Plan {d.name}</h2><p className="text-sm text-muted">Book on the provider's site. We label every link.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(links || []).map((l: any) => <LinkCard key={l.id} l={l} q={d.name} />)}</div>
      {(arts || []).length > 0 && <><h2 className="mt-10 text-3xl">Guides for {d.name}</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{arts!.map((a: any) => <Link key={a.slug} href={`/guides/${a.slug}`} className="card block p-4 hover:shadow-md"><p className="font-display text-xl font-semibold">{a.title}</p><p className="mt-1 text-sm text-muted">{a.excerpt}</p></Link>)}</div></>}</div></div>);
}
