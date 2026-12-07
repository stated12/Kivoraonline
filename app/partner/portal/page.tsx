import Link from "next/link";
import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/session";
import { SUPPLIER_STATUS, rupee, todayIST } from "@/lib/travel";
import { dayFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import PayButton from "@/components/PayButton";
import PartnerNav from "@/components/PartnerNav";
export const metadata = { title: "Host portal", robots: { index: false } };
export default async function Portal({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams, { sup, approved } = await requireSupplier("/partner/portal"), cnt = (q: any) => q.then((r: any) => r.count || 0), h = { count: "exact", head: true } as const;
  const [docs, props, live, pend, upcoming, { data: s }] = await Promise.all([cnt(db().from("supplier_documents").select("id", h).eq("supplier_id", sup.id)), cnt(db().from("properties").select("id", h).eq("supplier_id", sup.id)), cnt(db().from("properties").select("id", h).eq("supplier_id", sup.id).eq("status", "published")),
    cnt(db().from("bookings").select("id", h).eq("supplier_id", sup.id).eq("status", "awaiting_supplier")), cnt(db().from("bookings").select("id", h).eq("supplier_id", sup.id).eq("status", "confirmed").gte("check_out", todayIST())), db().from("settings").select("value").eq("key", "pro_price_minor").maybeSingle()]);
  const price = (m: string) => Number(s?.value?.[m]) || 0, pro = sup.plan === "pro" && sup.plan_until && sup.plan_until >= todayIST();
  const tone = approved ? "notice-ok" : sup.status === "rejected" || sup.status === "suspended" ? "notice-bad" : "notice-warn";
  const list: [boolean, string, string][] = [[true, "Application submitted", "/partner/apply"], [docs > 0, "Upload documents", "/partner/documents"], [approved, "Account approved by Kivora", "/partner/portal"], [props > 0, "Add a property", "/partner/properties"], [live > 0, "Property live", "/partner/properties"]];
  const plans: [number, string][] = [[1, "1 month"], [3, "3 months"], [12, "12 months"]];
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Home" /><h1 className="text-3xl">{sup.name}</h1><div className="mt-3"><Flash err={sp.e ? "Something went wrong." : undefined} ok={sp.ok} /></div>
    <div className={`notice mt-3 ${tone}`}>{SUPPLIER_STATUS[sup.status] || sup.status}{sup.review_note ? `: ${sup.review_note}` : ""}{!approved && sup.status !== "rejected" && sup.status !== "suspended" ? ". You can add property details now. Properties can be submitted once your account is approved." : ""}</div>
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{([["Properties", props, "/partner/properties"], ["Live", live, "/partner/properties"], ["Need reply", pend, "/partner/bookings"], ["Upcoming stays", upcoming, "/partner/bookings"]] as [string, number, string][]).map(([l, n, h2]) => <Link key={l} href={h2} className="card p-4"><p className="text-2xl font-bold">{n}</p><p className="text-sm text-muted">{l}</p></Link>)}</div>
    <h2 className="mt-6 text-xl">Checklist</h2><div className="mt-2 space-y-2">{list.map(([ok, t, h2]) => <Link key={t} href={h2} className="card flex items-center justify-between gap-2 p-3 text-sm"><span>{t}</span><span className={`chip ${ok ? "chip-ok" : "chip-warn"}`}>{ok ? "Done" : "To do"}</span></Link>)}</div>
    <h2 className="mt-6 text-xl">Plan</h2><div className="card mt-2 p-4"><p className="font-bold">{pro ? `Pro until ${dayFmt(sup.plan_until)}` : "Free plan"}</p><p className="mt-1 text-sm text-muted">Listing is free and commission applies only to bookings. Pro is optional.</p>
      {approved ? <div className="mt-3 grid gap-3 sm:grid-cols-3">{plans.map(([m, l]) => price(String(m)) > 0 && <div key={m} className="rounded-lg bg-soft p-3"><p className="mb-2 text-sm font-bold">{l}: {rupee(price(String(m)))}</p><PayButton body={{ kind: "plan", months: m }} label={`Buy Pro, ${l}`} done="/partner/portal?ok=Pro plan activated." /></div>)}</div> : <p className="mt-2 text-sm text-muted">Pro can be bought after your account is approved.</p>}</div></div>);
}
