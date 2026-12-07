import Link from "next/link";
import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/session";
import { PROPERTY_TYPES, PROP_STATUS } from "@/lib/travel";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import PartnerNav from "@/components/PartnerNav";
import { createProperty } from "../actions";
export const metadata = { title: "Properties", robots: { index: false } };
const ERR: Record<string, string> = { unapproved: "Your account must be approved before you can add a property.", missing: "Fill in the name, type, address and city.", rate: "Too many attempts. Please wait.", failed: "Could not create the property. Please try again." };
export default async function Props({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams, { sup, approved } = await requireSupplier("/partner/properties");
  const { data } = await db().from("properties").select("id,name,city,type,status,review_note").eq("supplier_id", sup.id).order("created_at", { ascending: false });
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Properties" /><h1 className="text-3xl">Properties</h1><div className="mt-3"><Flash err={sp.e ? ERR[sp.e] || "Something went wrong." : undefined} ok={sp.ok} /></div>
    <div className="mt-4 space-y-3">{(data || []).map((x: any) => <Link key={x.id} href={`/partner/properties/${x.id}`} className="card block p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-bold">{x.name}</p><p className="text-sm text-muted">{x.city} · {PROPERTY_TYPES.find((t) => t[0] === x.type)?.[1] || x.type}</p></div><span className={`chip ${x.status === "published" ? "chip-ok" : x.status === "rejected" ? "chip-bad" : "chip-warn"}`}>{PROP_STATUS[x.status] || x.status}</span></div>{x.review_note && <p className="mt-2 text-sm text-muted">Note from reviewer: {x.review_note}</p>}</Link>)}
      {!(data || []).length && <p className="card p-4 text-sm text-muted">No properties yet.</p>}</div>
    <h2 className="mt-8 text-xl">Add a property</h2>{!approved && <p className="notice notice-warn mt-2">You can add properties once your account is approved.</p>}
    {approved && <form action={createProperty} className="card mt-3 space-y-3 p-4"><div><label className="label" htmlFor="name">Property name</label><input id="name" name="name" className="input" required maxLength={120} /></div>
      <div><label className="label" htmlFor="type">Type</label><select id="type" name="type" className="input">{PROPERTY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label className="label" htmlFor="address">Address</label><input id="address" name="address" className="input" required maxLength={240} /></div>
      <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="city">City</label><input id="city" name="city" className="input" required maxLength={80} /></div><div><label className="label" htmlFor="state">State</label><input id="state" name="state" className="input" maxLength={80} /></div></div>
      <Submit pending="Creating...">Create property</Submit></form>}</div>);
}
