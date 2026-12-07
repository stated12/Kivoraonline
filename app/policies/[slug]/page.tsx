import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { POLICIES_TEXT } from "@/lib/policies";
export function generateStaticParams() { return Object.keys(POLICIES_TEXT).map((slug) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { const p = POLICIES_TEXT[(await params).slug]; return { title: p?.title || "Policy" }; }
export default async function Policy({ params }: { params: Promise<{ slug: string }> }) {
  const p = POLICIES_TEXT[(await params).slug]; if (!p) notFound();
  return (<div className="wrap max-w-3xl py-8"><p className="notice notice-warn">Draft for lawyer review. Not final legal text.</p><h1 className="mt-4 text-3xl">{p.title}</h1>
    <div className="prose-page">{p.sections.map(([h, ps]) => <section key={h}><h2>{h}</h2>{ps.map((t, i) => <p key={i}>{t}</p>)}</section>)}</div></div>);
}
