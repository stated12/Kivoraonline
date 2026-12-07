import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { reviewSet, reportResolve } from "../actions";
import { errMsg } from "../msg";
export const metadata = { title: "Reviews", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Reviews({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/reviews", "ops_admin", "support_agent"), sp = await searchParams;
  const [{ data: rep }, { data: rv }] = await Promise.all([
    db().from("review_reports").select("id,reason,created_at,reviews(id,rating,title,body,status,properties(name))").eq("status", "open").order("created_at").limit(50),
    db().from("reviews").select("id,rating,title,body,status,created_at,properties(name)").order("created_at", { ascending: false }).limit(30)]);
  const Card = ({ r, extra }: { r: any; extra?: any }) => (<div className="card p-4"><p className="font-bold">{"★".repeat(r.rating)} {r.title} <span className="chip">{r.status}</span></p><p className="text-sm text-muted">{r.properties?.name}</p><p className="mt-1 text-sm">{r.body}</p>{extra}
    <form action={reviewSet} className="mt-2 flex gap-2"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={r.status === "hidden" ? "visible" : "hidden"} /><Submit className="btn btn-line btn-sm">{r.status === "hidden" ? "Restore" : "Hide"}</Submit></form></div>);
  return (<><AdminNav roles={p.roles} /><div className="wrap py-6"><h1 className="text-3xl">Reviews</h1><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <h2 className="mt-6 text-xl">Reported ({rep?.length || 0})</h2><div className="mt-2 space-y-3">{(rep || []).map((x: any) => x.reviews && <Card key={x.id} r={x.reviews} extra={<div className="mt-2 rounded-lg bg-warn-soft p-2 text-sm"><b>Report:</b> {x.reason} · {dateFmt(x.created_at, "Asia/Kolkata")}<form action={reportResolve} className="mt-2"><input type="hidden" name="id" value={x.id} /><Submit className="btn btn-line btn-sm">Mark resolved</Submit></form></div>} />)}{!rep?.length && <p className="text-sm text-muted">Nothing reported.</p>}</div>
    <h2 className="mt-8 text-xl">Latest reviews</h2><div className="mt-2 space-y-3">{(rv || []).map((r: any) => <Card key={r.id} r={r} />)}{!rv?.length && <p className="text-sm text-muted">No reviews yet.</p>}</div></div></>);
}
