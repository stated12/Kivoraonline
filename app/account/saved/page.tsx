import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import StayCard from "@/components/StayCard";
export const metadata = { title: "Saved stays", robots: { index: false } };
export default async function Saved() {
  const p = await requireUser("/account/saved");
  const { data: s } = await db().from("saved_items").select("property_id").eq("user_id", p.id).order("created_at", { ascending: false }).limit(60); const ids = (s || []).map((x: any) => x.property_id);
  const { data: pr } = ids.length ? await db().from("properties").select("id,name,slug,type,city,state,direct_deal,cancel_policy").in("id", ids).eq("status", "published") : { data: [] };
  const { data: m } = ids.length ? await db().from("property_media").select("property_id,path").in("property_id", ids).eq("rights_confirmed", true).order("sort") : { data: [] };
  const hero = new Map<string, string>(); for (const x of m || []) if (!hero.has(x.property_id)) hero.set(x.property_id, x.path);
  return (<div className="wrap py-8"><h1 className="text-3xl">Saved stays</h1>
    {(pr || []).length ? <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pr!.map((x: any) => <StayCard key={x.id} s={{ ...x, hero_path: hero.get(x.id) || null, rating_n: 0 }} />)}</div> : <div className="card mt-4 p-6"><p className="font-bold">Nothing saved yet.</p><Link href="/stays" className="btn btn-primary mt-3">Browse stays</Link></div>}</div>);
}
