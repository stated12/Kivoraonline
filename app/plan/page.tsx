import Link from "next/link";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/session";
import { dayFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import { createTrip } from "./actions";
export const metadata = { title: "Trip planner", description: "Plan a trip, track each booking separately and keep a running estimate against your budget." };
export const dynamic = "force-dynamic";
const MSG: Record<string, string> = { title: "Give the trip a name (2+ characters).", rate: "Too many trips created. Try again later.", limit: "You have reached the trip limit.", save: "Could not create the trip." };
export default async function Plan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, p = await getProfile().catch(() => null);
  if (!p) return (<div className="wrap max-w-2xl py-8"><h1 className="text-3xl">Trip planner</h1><div className="card mt-4 p-5"><p>Collect stays, activities and transport in one place, see a running estimate against your budget and share a read-only link with friends.</p><p className="mt-2 text-sm text-muted">Each item is booked and paid separately. The planner is a checklist, not a package.</p><Link href="/login?next=/plan" className="btn btn-primary mt-4">Sign in to start planning</Link></div></div>);
  const { data } = await db().from("trips").select("id,title,destination,starts,ends").eq("user_id", p.id).order("updated_at", { ascending: false }).limit(50);
  return (<div className="wrap max-w-2xl py-8"><h1 className="text-3xl">Trip planner</h1><div className="mt-3"><Flash err={sp.e ? MSG[sp.e] : undefined} ok={sp.ok} /></div>
    <form action={createTrip} className="card mt-3 space-y-3 p-4"><div><label className="label" htmlFor="t">Trip name</label><input id="t" name="title" required minLength={2} maxLength={100} placeholder="e.g. Rishikesh long weekend" className="input" /></div><div><label className="label" htmlFor="d">Destination (optional)</label><input id="d" name="destination" maxLength={100} className="input" /></div><Submit pending="Creating...">Create trip</Submit></form>
    <div className="mt-4 space-y-3">{(data || []).map((t: any) => <Link key={t.id} href={`/plan/${t.id}`} className="card block p-4"><p className="font-bold">{t.title}</p><p className="text-sm text-muted">{t.destination || "No destination yet"}{t.starts ? ` · ${dayFmt(t.starts)}${t.ends ? " → " + dayFmt(t.ends) : ""}` : ""}</p></Link>)}{!data?.length && <p className="card p-4 text-sm text-muted">No trips yet.</p>}</div></div>);
}
