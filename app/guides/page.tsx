import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { ARTICLE_CATEGORIES } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
export const metadata: Metadata = { title: "Travel guides", description: "Sourced, dated travel guides for budget travellers in India." };
export const dynamic = "force-dynamic";
const PAGE = 12;
import { ensureStarterGuides } from "@/lib/guides";
export default async function Guides({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await ensureStarterGuides();
  const sp = await searchParams, cat = ARTICLE_CATEGORIES.some((c) => c[0] === sp.cat) ? sp.cat! : "", page = Math.max(parseInt(sp.page || "1") || 1, 1), now = new Date().toISOString();
  let q = db().from("articles").select("slug,title,excerpt,category,hero_path,hero_alt,published_at,last_verified", { count: "exact" }).or(`status.eq.published,and(status.eq.scheduled,publish_at.lte.${now})`).order("published_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (cat) q = q.eq("category", cat);
  const { data, count } = await q, pages = Math.max(Math.ceil((count || 0) / PAGE), 1);
  const href = (c: string, pg: number) => `/guides?${new URLSearchParams({ ...(c ? { cat: c } : {}), ...(pg > 1 ? { page: String(pg) } : {}) })}`;
  return (<div className="wrap max-w-4xl py-8"><h1 className="text-3xl">Travel guides</h1><p className="mt-1 text-muted">Every guide lists its sources and when it was last checked.</p>
    <div className="mt-4 flex flex-wrap gap-2"><Link href="/guides" className={`chip ${!cat ? "chip-ok" : ""}`}>All</Link>{ARTICLE_CATEGORIES.map((c) => <Link key={c[0]} href={href(c[0], 1)} className={`chip ${cat === c[0] ? "chip-ok" : ""}`}>{c[1]}</Link>)}</div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">{(data || []).map((a: any) => <Link key={a.slug} href={`/guides/${a.slug}`} className="card block overflow-hidden hover:shadow-md">
      {a.hero_path && /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaUrl(a.hero_path)} alt={a.hero_alt || ""} loading="lazy" className="aspect-[16/9] w-full object-cover" />}
      <div className="p-4"><span className="chip">{ARTICLE_CATEGORIES.find((c) => c[0] === a.category)?.[1] || a.category}</span><h2 className="mt-2 text-lg">{a.title}</h2>{a.excerpt && <p className="mt-1 text-sm text-muted">{a.excerpt}</p>}<p className="mt-2 text-xs text-muted">{a.last_verified ? `Checked ${dayFmt(a.last_verified)}` : dayFmt(a.published_at)}</p></div></Link>)}</div>
    {!data?.length && <p className="card mt-5 p-6 text-muted">No guides published yet.</p>}
    {pages > 1 && <div className="mt-6 flex items-center justify-between text-sm">{page > 1 ? <Link className="btn btn-line btn-sm" href={href(cat, page - 1)}>Previous</Link> : <span />}<span className="text-muted">Page {page} of {pages}</span>{page < pages ? <Link className="btn btn-line btn-sm" href={href(cat, page + 1)}>Next</Link> : <span />}</div>}
  </div>);
}
