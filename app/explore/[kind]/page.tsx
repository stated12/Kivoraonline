import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { kindOf } from "@/lib/kinds";
import LinkCard from "@/components/LinkCard";
export const revalidate = 300;
export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }) { const k = kindOf((await params).kind); return { title: k?.label || "Explore", description: k?.blurb }; }
export default async function Kind({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { kind } = await params, sp = await searchParams, k = kindOf(kind); if (!k) notFound(); if (kind === "stay") redirect("/stays"); if (kind === "gear") redirect("/shop");
  const q = (sp.q || "").slice(0, 80);
  const { data } = await db().from("partner_links").select("*").eq("kind", kind).eq("active", true).order("sort").limit(60);
  return (<div className="wrap py-8"><p className="text-sm text-muted"><Link href="/explore" className="underline">Everything for your trip</Link></p><h1 className="mt-1 text-4xl">{k.icon} {k.label}</h1><p className="mt-2 max-w-2xl text-muted">{k.blurb} These are provided by other companies; you book and pay on their site.</p>
    <form className="mt-4 flex max-w-md gap-2"><input name="q" defaultValue={q} placeholder="Where are you going?" className="input" maxLength={80} /><button className="btn btn-dark">Set</button></form>
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(data || []).map((l: any) => <LinkCard key={l.id} l={l} q={q} />)}</div>
    {!data?.length && <div className="card mt-6 p-6"><p className="font-bold">We're setting this up.</p><p className="mt-1 text-sm text-muted">Trusted providers for {k.label.toLowerCase()} are being added. Meanwhile, see our <Link href="/guides" className="underline">travel guides</Link>.</p></div>}</div>);
}
