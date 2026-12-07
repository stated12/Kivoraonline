import Link from "next/link";
import type { Metadata } from "next";
import SearchBox from "@/components/SearchBox";
import StayCard from "@/components/StayCard";
import { db } from "@/lib/db";
import { PROPERTY_TYPES, LUXURY_TYPES, VALUE_TYPES, MEALS, isDay, nightsBetween, rupee } from "@/lib/travel";
export const metadata: Metadata = { title: "Stays", description: "Compare hotels, resorts, villas and homestays with the total price including taxes." };
type SP = Record<string, string | undefined>;
const PAGE = 12;
export default async function Stays({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ci = sp.in && isDay(sp.in) ? sp.in : null, co = sp.out && isDay(sp.out) ? sp.out : null;
  const dated = !!(ci && co && nightsBetween(ci, co) >= 1 && nightsBetween(ci, co) <= 30);
  const adults = Math.min(Math.max(parseInt(sp.adults || "2") || 2, 1), 12), children = Math.min(Math.max(parseInt(sp.children || "0") || 0, 0), 8), page = Math.max(parseInt(sp.page || "1") || 1, 1);
  const max = parseInt(sp.max || "") || null, sort = ["price", "price_desc", "rating"].includes(sp.sort || "") ? sp.sort! : "price";
  const type = PROPERTY_TYPES.some((t) => t[0] === sp.type) ? sp.type! : null, meal = MEALS.some((m) => m[0] === sp.meal) ? sp.meal! : null;
  const { data, error } = await db().rpc("search", { p_q: (sp.q || "").trim().slice(0, 80) || null, p_country: null, p_in: dated ? ci : null, p_out: dated ? co : null, p_adults: adults, p_children: children, p_rooms: 1, p_type: type, p_max_total: max, p_meal: meal, p_free_cancel: sp.free === "1" ? true : null, p_sort: sort, p_limit: PAGE, p_offset: (page - 1) * PAGE });
  const rows: any[] = data || []; const total = rows[0]?.total ?? 0;
  const base = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);
  const link = (o: Record<string, string | null>) => { const u = new URLSearchParams(base); for (const [k, v] of Object.entries(o)) v === null ? u.delete(k) : u.set(k, v); return "/stays?" + u.toString(); };
  const carry = dated ? `?in=${ci}&out=${co}&adults=${adults}&children=${children}` : "";
  const { data: pl } = await db().from("partner_links").select("id,label,is_affiliate").eq("active", true).eq("kind", "stay").order("sort").limit(4);
  return (<div className="wrap py-6">
    <SearchBox v={{ q: sp.q || "", in: ci || "", out: co || "", adults: String(adults), children: String(children) }} />
    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="font-bold">Budget:</span>{[[150000, "₹1,500"], [300000, "₹3,000"], [600000, "₹6,000"], [1000000, "₹10,000"]].map(([v, l]) => <Link key={v as number} href={link({ max: String(max === v ? "" : v) || null, page: null })} className={`chip ${max === v ? "chip-ok" : ""}`}>{dated ? "Total " : "Per stay "}under {l}</Link>)}
      <Link href={link({ free: sp.free === "1" ? null : "1", page: null })} className={`chip ${sp.free === "1" ? "chip-ok" : ""}`}>Free cancellation</Link></div>
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span className="font-bold">Luxury:</span>{PROPERTY_TYPES.filter((t) => LUXURY_TYPES.includes(t[0])).map(([k, l]) => <Link key={k} href={link({ type: type === k ? null : k, page: null })} className={`chip ${type === k ? "chip-ok" : ""}`}>{l}</Link>)}<span className="font-bold">Smart:</span>{PROPERTY_TYPES.filter((t) => VALUE_TYPES.includes(t[0])).map(([k, l]) => <Link key={k} href={link({ type: type === k ? null : k, page: null })} className={`chip ${type === k ? "chip-ok" : ""}`}>{l}</Link>)}
      <span className="ml-auto"><span className="font-bold">Sort:</span> {[["price", "Lowest price"], ["rating", "Best rated"]].map(([k, l]) => <Link key={k} href={link({ sort: k, page: null })} className={`ml-1 ${sort === k ? "font-extrabold text-brand-dark" : "text-muted"}`}>{l}</Link>)}</span></div>
    {!dated && <p className="mt-3 notice notice-warn">Pick check-in and check-out dates to see the total price including taxes for your stay.</p>}
    {error && <p className="mt-3 notice notice-bad" role="alert">Search is temporarily unavailable. Please try again in a minute.</p>}
    <p className="mt-4 text-sm text-muted">{total} stay{total === 1 ? "" : "s"} found{max ? ` under ${rupee(max)}` : ""}</p>
    {rows.length ? <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((s) => <StayCard key={s.property_id} s={s} qs={carry} />)}</div>
      : !error && <div className="card mt-3 p-6"><p className="font-bold">No verified stays match yet.</p><p className="mt-1 text-sm text-muted">We only show properties we have approved, so new areas fill up as hosts join. Try a wider budget or different dates.</p></div>}
    {total > PAGE && <div className="mt-6 flex items-center justify-between text-sm">{page > 1 ? <Link className="btn btn-line btn-sm" href={link({ page: String(page - 1) })}>← Previous</Link> : <span />}<span className="text-muted">Page {page} of {Math.ceil(total / PAGE)}</span>{page * PAGE < total ? <Link className="btn btn-line btn-sm" href={link({ page: String(page + 1) })}>Next →</Link> : <span />}</div>}
    {(pl || []).length > 0 && <section className="card mt-8 p-4"><p className="font-bold">Also compare on partner sites</p><p className="text-sm text-muted">Opens the partner site. Prices and booking happen there, not on Kivora.</p><div className="mt-3 flex flex-wrap gap-2">{pl!.map((l: any) => <a key={l.id} className="btn btn-line btn-sm" rel="nofollow sponsored noopener" href={`/go/${l.id}?q=${encodeURIComponent(sp.q || "")}&in=${ci || ""}&out=${co || ""}&adults=${adults}&children=${children}`}>{l.label}</a>)}</div></section>}
  </div>);
}
