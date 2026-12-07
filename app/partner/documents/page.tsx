import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/session";
import { DOC_KINDS } from "@/lib/travel";
import { signedUrl } from "@/lib/media";
import { dayFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import PartnerNav from "@/components/PartnerNav";
import { uploadDoc } from "../actions";
export const metadata = { title: "Documents", robots: { index: false } };
const ERR: Record<string, string> = { kind: "Choose a document type.", rate: "Too many uploads. Please wait.", many: "Document limit reached.", file: "That file could not be uploaded. Use a PDF, JPG, PNG or WebP under 3 MB.", nofile: "Choose a file to upload." };
export default async function Docs({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const sp = await searchParams, { sup } = await requireSupplier("/partner/documents");
  const { data } = await db().from("supplier_documents").select("*").eq("supplier_id", sup.id).order("created_at", { ascending: false });
  const docs = await Promise.all((data || []).map(async (d: any) => ({ ...d, url: await signedUrl(d.path) })));
  return (<div className="wrap max-w-3xl py-8"><PartnerNav active="Documents" /><h1 className="text-3xl">Documents</h1>
    <p className="mt-2 text-sm text-muted">Private. Only Kivora reviewers can see these. PDF, JPG, PNG or WebP, up to 3 MB each. Typical set: business registration, tax registration, property licence or permit, proof of ownership, bank proof for payouts.</p>
    <div className="mt-4"><Flash err={sp.e ? ERR[sp.e] || "Something went wrong." : undefined} ok={sp.ok} /></div>
    <form action={uploadDoc} className="card mt-4 space-y-3 p-4"><div><label className="label" htmlFor="kind">Document type</label><select id="kind" name="kind" className="input">{DOC_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label className="label" htmlFor="file">File</label><input id="file" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="input" required /></div><Submit pending="Uploading...">Upload</Submit></form>
    <div className="mt-5 space-y-3">{docs.map((d: any) => <div key={d.id} className="card flex flex-wrap items-center justify-between gap-2 p-4"><div><p className="font-bold">{DOC_KINDS.find((k) => k[0] === d.kind)?.[1] || d.kind}</p><p className="text-sm text-muted">{dayFmt(d.created_at)}{d.note ? " · " + d.note : ""}</p></div>
      <div className="flex items-center gap-2"><span className={`chip ${d.status === "ok" ? "chip-ok" : d.status === "rejected" ? "chip-bad" : "chip-warn"}`}>{d.status === "ok" ? "Accepted" : d.status === "rejected" ? "Rejected" : "Pending review"}</span>{d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm">View</a>}</div></div>)}
      {!docs.length && <p className="card p-4 text-sm text-muted">No documents uploaded yet.</p>}</div></div>);
}
