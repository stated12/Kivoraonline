import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { rupee } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
export const metadata = { title: "Shared trip plan", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const KIND: Record<string, string> = { stay: "Stay", experience: "Experience", transport: "Transport", note: "Note" };
export default async function Shared({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params; if (!/^[0-9a-f]{20,64}$/.test(token)) notFound();
  const { data: t } = await db().from("trips").select("id,title,destination,starts,ends,travellers,budget_minor").eq("share_token", token).maybeSingle(); if (!t) notFound();
  const { data: items } = await db().from("trip_items").select("id,kind,title,day,status,est_cost_minor").eq("trip_id", t.id).order("sort").order("created_at");
  const total = (items || []).filter((i: any) => i.status !== "cancelled" && i.status !== "failed").reduce((a: number, i: any) => a + (i.est_cost_minor || 0), 0);
  return (<div className="wrap max-w-2xl py-8"><p className="kicker">Shared trip plan (read only)</p><h1 className="mt-1 text-3xl">{t.title}</h1>
    <p className="text-muted">{t.destination || ""}{t.starts ? ` · ${dayFmt(t.starts)}${t.ends ? " → " + dayFmt(t.ends) : ""}` : ""} · {t.travellers} traveller{t.travellers > 1 ? "s" : ""}</p>
    <div className="mt-4 space-y-3">{(items || []).map((i: any) => <div key={i.id} className="card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{i.title}</p><span className="chip">{KIND[i.kind]}</span></div><p className="text-sm text-muted">{i.day ? dayFmt(i.day) + " · " : ""}{i.est_cost_minor ? "Est. " + rupee(i.est_cost_minor) : "No estimate"} · {i.status}</p></div>)}{!items?.length && <p className="card p-4 text-sm text-muted">Nothing added yet.</p>}</div>
    <p className="card mt-4 p-4 font-bold">Estimated total {rupee(total)}{t.budget_minor ? <span className="font-normal text-muted"> of {rupee(t.budget_minor)} budget</span> : null}</p>
    <p className="mt-2 text-xs text-muted">Estimates are the planner&apos;s own figures. Each item is booked and paid separately.</p>
    <Link href="/stays" className="btn btn-primary mt-4">Find stays on Kivora</Link></div>);
}
