import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { signedUrl } from "@/lib/media";
import { SUPPLIER_STATUS, DOC_KINDS } from "@/lib/travel";
import { dateFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { decideSupplier, decideDocument } from "../../actions";
export const metadata = { title: "Review supplier", robots: { index: false } };
export const dynamic = "force-dynamic";
import { errMsg } from "../../msg";
export default async function Supplier({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams; if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const p = await requireStaff("/admin/suppliers/" + id, "ops_admin");
  const { data: s } = await db().from("suppliers").select("*").eq("id", id).maybeSingle(); if (!s) notFound();
  const [{ data: docs }, { data: mem }, { data: agr }] = await Promise.all([db().from("supplier_documents").select("*").eq("supplier_id", id).order("created_at"), db().from("supplier_members").select("user_id,role").eq("supplier_id", id), db().from("supplier_agreements").select("version,accepted_at").eq("supplier_id", id).order("accepted_at", { ascending: false }).limit(1)]);
  const ids = (mem || []).map((m: any) => m.user_id), { data: prof } = ids.length ? await db().from("profiles").select("id,email,full_name").in("id", ids) : { data: [] };
  const urls = await Promise.all((docs || []).map((d: any) => signedUrl(d.path)));
  const row = (k: string, v: any) => v ? <div className="flex justify-between gap-3 py-1 text-sm"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold break-words">{v}</dd></div> : null;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><Link href="/admin/suppliers" className="text-sm underline">All suppliers</Link><h1 className="mt-1 text-3xl">{s.name}</h1>
    <div className="mt-2"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className="card mt-3 p-4"><span className="chip">{SUPPLIER_STATUS[s.status]}</span><dl className="mt-2 divide-y divide-line">{row("Legal name", s.legal_name)}{row("Type", s.kind.replace(/_/g, " "))}{row("Address", `${s.address}, ${s.city}${s.state ? ", " + s.state : ""}, ${s.country}`)}{row("Tax ID", s.tax_id)}{row("Contact", `${s.contact_name} · ${s.contact_phone}`)}{row("Email", s.contact_email)}{row("Website", s.website)}{row("Licence note", s.licence_note)}{row("Plan", s.plan + (s.plan_until ? " until " + s.plan_until : ""))}{row("Agreement", agr?.[0] ? `${agr[0].version}, ${dateFmt(agr[0].accepted_at, "Asia/Kolkata")}` : "Not accepted")}{row("Last review", s.reviewed_at ? dateFmt(s.reviewed_at, "Asia/Kolkata") : "")}{row("Review note", s.review_note)}</dl></div>
    <h2 className="mt-5 text-xl">Documents</h2><div className="mt-2 space-y-2">{(docs || []).map((d: any, i: number) => <div key={d.id} className="card p-3 text-sm"><p className="font-bold">{DOC_KINDS.find((k) => k[0] === d.kind)?.[1] || d.kind} <span className="chip ml-1">{d.status}</span></p>{urls[i] ? <a className="underline" href={urls[i]!} target="_blank" rel="noopener noreferrer">Open (link valid 10 minutes)</a> : <span className="text-muted">File unavailable</span>}
      <form action={decideDocument} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={d.id} /><input name="note" defaultValue={d.note || ""} className="input flex-1" placeholder="Note" maxLength={200} /><select name="status" className="input w-auto" defaultValue={d.status}><option value="pending">Pending</option><option value="ok">OK</option><option value="rejected">Rejected</option></select><Submit className="btn btn-line btn-sm" pending="Saving...">Save</Submit></form></div>)}{!docs?.length && <p className="card p-3 text-sm text-muted">No documents uploaded.</p>}</div>
    <h2 className="mt-5 text-xl">Members</h2><ul className="mt-2 space-y-1 text-sm">{(mem || []).map((m: any) => { const u = (prof || []).find((x: any) => x.id === m.user_id); return <li key={m.user_id} className="card p-3">{u?.email || m.user_id} {u?.full_name ? `(${u.full_name})` : ""} <span className="chip ml-1">{m.role}</span></li>; })}</ul>
    <form action={decideSupplier} className="card mt-5 grid gap-2 p-4"><input type="hidden" name="id" value={s.id} /><h2 className="text-xl">Decision</h2>
      <label className="label" htmlFor="d">Outcome</label><select id="d" name="decision" className="input" defaultValue=""><option value="" disabled>Choose...</option><option value="approve">Approve</option><option value="more_info">Ask for more information</option><option value="reject">Reject</option><option value="suspend">Suspend</option></select>
      <label className="label" htmlFor="n">Note to the supplier (required unless approving; they will see it)</label><textarea id="n" name="review_note" className="input" maxLength={1000} defaultValue={s.review_note || ""} /><Submit pending="Saving...">Save decision</Submit></form></div></>);
}
