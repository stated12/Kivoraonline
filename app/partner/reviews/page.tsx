import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/session";
import { dayFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import PartnerNav from "@/components/PartnerNav";
import { replyReview } from "../actions";
export const metadata = { title: "Reviews", robots: { index: false } };
export default async function Reviews({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams, { sup } = await requireSupplier("/partner/reviews");
  const { data: props } = await db().from("properties").select("id").eq("supplier_id", sup.id), ids = (props || []).map((x: any) => x.id);
  const { data } = ids.length ? await db().from("reviews").select("*, properties(name)").in("property_id", ids).in("status", ["visible", "reported"]).order("created_at", { ascending: false }).limit(100) : { data: [] };
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Reviews" /><h1 className="text-3xl">Reviews</h1><p className="mt-1 text-sm text-muted">You can reply once to each review. Replies are public. To report an unfair review, contact support.</p>
    <div className="mt-3"><Flash err={sp.e ? "Write a reply of at least 2 characters. Each review can be answered once." : undefined} ok={sp.ok} /></div>
    <div className="mt-4 space-y-3">{(data || []).map((r: any) => <div key={r.id} className="card p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} {r.title || ""}</p><span className="text-sm text-muted">{r.properties?.name} · {dayFmt(r.created_at)}</span></div>
      {r.body && <p className="mt-2 whitespace-pre-line text-sm">{r.body}</p>}
      {r.supplier_reply ? <p className="mt-3 rounded-lg bg-soft p-3 text-sm"><b>Your reply:</b> {r.supplier_reply}</p> : <form action={replyReview} className="mt-3 grid gap-2"><input type="hidden" name="id" value={r.id} /><textarea name="reply" rows={3} maxLength={1000} required minLength={2} className="input" aria-label="Your reply" placeholder="Write a polite, factual reply" /><Submit pending="Posting...">Post reply</Submit></form>}</div>)}
      {!(data || []).length && <p className="card p-4 text-sm text-muted">No reviews yet.</p>}</div></div>);
}
