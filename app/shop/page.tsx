import Link from "next/link";
import { db } from "@/lib/db";
import LinkCard from "@/components/LinkCard";
export const metadata = { title: "Travel gear", description: "Luggage, adapters, power banks and other travel essentials, linked from trusted retailers." };
export const revalidate = 300;
export default async function Shop() {
  const { data } = await db().from("partner_links").select("*").eq("kind", "gear").eq("active", true).order("sort").limit(60);
  return (<div className="wrap py-8"><p className="kicker">Pack smart</p><h1 className="mt-1 text-4xl">Travel gear</h1><p className="mt-2 max-w-2xl text-muted">Trip essentials from trusted retailers. You buy on the retailer's site. As an affiliate we may earn a small commission at no extra cost to you, and we only list items we would pack ourselves.</p>
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(data || []).map((l: any) => <LinkCard key={l.id} l={l} />)}</div>
    {!data?.length && <p className="mt-6 text-muted">New picks are coming soon. <Link href="/guides" className="underline">Read our travel guides</Link> in the meantime.</p>}</div>);
}
