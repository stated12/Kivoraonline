import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { ARTICLE_CATEGORIES } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
type P = { params: Promise<{ slug: string }> };
async function get(slug: string) {
  const { data } = await db().from("articles").select("*").eq("slug", slug).in("status", ["published", "scheduled"]).maybeSingle();
  if (!data || (data.status === "scheduled" && (!data.publish_at || Date.parse(data.publish_at) > Date.now()))) return null; return data;
}
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await get((await params).slug); if (!a) return { title: "Guide not found", robots: { index: false } };
  return { title: a.seo_title || a.title, description: a.seo_desc || a.excerpt || undefined, alternates: a.canonical ? { canonical: a.canonical } : undefined, robots: a.noindex ? { index: false, follow: true } : undefined, openGraph: { title: a.seo_title || a.title, description: a.seo_desc || a.excerpt || undefined, images: a.hero_path ? [mediaUrl(a.hero_path)] : undefined } };
}
/** Plain, safe rendering: blank-line separated paragraphs and "## " headings only. React escapes all text; no HTML is ever injected. */
function Body({ text }: { text: string }) {
  return <>{text.replace(/\r/g, "").split(/\n{2,}/).map((blk, i) => { const t = blk.trim(); if (!t) return null; return t.startsWith("## ") ? <h2 key={i}>{t.slice(3).trim()}</h2> : <p key={i} className="whitespace-pre-line">{t}</p>; })}</>;
}
export default async function Guide({ params }: P) {
  const a = await get((await params).slug); if (!a) notFound();
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.seo_desc || a.excerpt || undefined, image: a.hero_path ? [mediaUrl(a.hero_path)] : undefined, datePublished: a.published_at || undefined, dateModified: a.updated_at, author: a.author_name ? { "@type": "Person", name: a.author_name } : undefined };
  return (<article className="wrap max-w-3xl py-8">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    <p className="text-sm text-muted"><Link href="/guides" className="underline">Guides</Link> / {ARTICLE_CATEGORIES.find((c) => c[0] === a.category)?.[1] || a.category}</p>
    <h1 className="mt-2 text-3xl">{a.title}</h1>
    <p className="mt-2 text-sm text-muted">{a.author_name ? `By ${a.author_name} · ` : ""}{a.published_at ? `Published ${dayFmt(a.published_at)}` : ""}{a.last_verified ? ` · Last verified ${dayFmt(a.last_verified)}` : ""}</p>
    {a.hero_path && <figure className="mt-4">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={mediaUrl(a.hero_path)} alt={a.hero_alt || ""} className="w-full rounded-xl object-cover" />{a.hero_credit && <figcaption className="mt-1 text-xs text-muted">Photo: {a.hero_credit}</figcaption>}</figure>}
    <div className="prose-page mt-4"><Body text={a.body} /></div>
    {a.sources && <section className="card mt-8 p-4"><h2 className="text-base">Sources</h2><p className="mt-1 whitespace-pre-line text-sm text-muted">{a.sources}</p><p className="mt-2 text-xs text-muted">Prices, timings and rules change. Check with the provider before you travel.</p></section>}
  </article>);
}
