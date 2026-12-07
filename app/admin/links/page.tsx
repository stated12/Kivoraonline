import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import ImageInput from "@/components/ImageInput";
import { KINDS, kindOf } from "@/lib/kinds";
import { DESTINATIONS } from "@/lib/destinations";
import { saveLink, toggleLink, deleteLink } from "../link-actions";
export const metadata = { title: "Links and shop", robots: { index: false } };
export const dynamic = "force-dynamic";
const ERR: Record<string, string> = { fields: "Choose a kind and enter a name.", url: "The link must start with https:// and may only use {q} {in} {out} {adults} {children}.", bad_id: "Not found.", dest: "Unknown destination.", image: "The image could not be uploaded (JPG or PNG, under 5 MB).", failed: "Could not save. Run SQL part 11 and try again." };
export default async function Links({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/links", "ops_admin", "content_editor"), sp = await searchParams;
  const { data: rows } = await db().from("partner_links").select("*").order("kind").order("sort").limit(300);
  const since = new Date(Date.now() - 30 * 86400000).toISOString(); const { data: cl } = await db().from("partner_clicks").select("link_id").gte("created_at", since).limit(20000); const n: Record<string, number> = {}; for (const c of cl || []) if (c.link_id) n[c.link_id] = (n[c.link_id] || 0) + 1;
  const edit = sp.edit ? (rows || []).find((r: any) => r.id === sp.edit) : null;
  return (<><AdminNav roles={p.roles} /><div className="wrap py-6"><h1 className="text-3xl">Links and shop</h1><p className="mt-1 max-w-2xl text-sm text-muted">Add an affiliate link, partner link or official site for any company: stays, flights, transfers, parking, insurance, eSIM, visas, forex or a product for the travel gear shop. Paste the exact link from the company's affiliate dashboard. Optional placeholders: {"{q}"} place, {"{in}"} check-in, {"{out}"} check-out, {"{adults}"}, {"{children}"}.</p>
    <div className="mt-3"><Flash err={ERR[sp.e || ""] } ok={sp.ok ? "Saved." : undefined} /></div>
    <form id="form" action={saveLink} className="card mt-4 grid gap-3 p-4"><p className="font-bold">{edit ? "Edit link" : "Add a link"}</p>{edit && <input type="hidden" name="id" value={edit.id} />}
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="kind">Kind</label><select id="kind" name="kind" defaultValue={edit?.kind || "stay"} className="input">{KINDS.map((k) => <option key={k.key} value={k.key}>{k.icon} {k.label}</option>)}</select></div>
        <div><label className="label" htmlFor="label">Name shown to travellers</label><input id="label" name="label" required defaultValue={edit?.label || ""} className="input" maxLength={80} placeholder="e.g. Agoda: hotels in {place}" /></div></div>
      <div><label className="label" htmlFor="url_template">Link (https)</label><input id="url_template" name="url_template" required defaultValue={edit?.url_template || ""} className="input" maxLength={800} placeholder="https://..." /></div>
      <div className="grid gap-3 sm:grid-cols-3"><div className="sm:col-span-2"><label className="label" htmlFor="note">Short description</label><input id="note" name="note" defaultValue={edit?.note || ""} className="input" maxLength={240} /></div><div><label className="label" htmlFor="cta">Button text</label><input id="cta" name="cta" defaultValue={edit?.cta || ""} className="input" maxLength={30} placeholder="Compare" /></div></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="destination">Only for destination (optional)</label><select id="destination" name="destination" defaultValue={edit?.destination || ""} className="input"><option value="">All destinations</option>{DESTINATIONS.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</select></div><div><label className="label">Picture (optional, for shop items)</label><ImageInput name="image" /></div></div>
      <label className="flex gap-2 text-sm"><input type="checkbox" name="is_affiliate" defaultChecked={edit ? edit.is_affiliate : true} className="mt-1" /><span>This is an affiliate link (we earn commission). Untick for plain or official links. This changes the label shown to travellers.</span></label>
      <Submit>{edit ? "Save changes" : "Add link"}</Submit></form>
    <h2 className="mt-8 text-xl">All links ({rows?.length || 0})</h2>
    <div className="mt-2 space-y-3">{(rows || []).map((r: any) => <div key={r.id} className="card p-4"><div className="flex flex-wrap items-center gap-2"><span className="chip">{kindOf(r.kind)?.icon} {kindOf(r.kind)?.label}</span><span className={`chip ${r.active ? "chip-ok" : ""}`}>{r.active ? "Live" : "Hidden"}</span><span className="chip">{r.is_affiliate ? "Affiliate" : "Plain link"}</span>{r.destination && <span className="chip">{r.destination}</span>}</div>
      <p className="mt-2 font-bold">{r.label}</p><p className="break-all text-xs text-muted">{r.url_template}</p><p className="mt-1 text-xs text-muted">Clicks, last 30 days: {n[r.id] || 0}</p>
      <div className="mt-2 flex flex-wrap gap-2"><a href={`/admin/links?edit=${r.id}#form`} className="btn btn-line btn-sm">Edit</a><form action={toggleLink}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="on" value={r.active ? "0" : "1"} /><Submit className="btn btn-line btn-sm">{r.active ? "Hide" : "Show"}</Submit></form><form action={deleteLink}><input type="hidden" name="id" value={r.id} /><Submit className="btn btn-line btn-sm" pending="...">Delete</Submit></form></div></div>)}</div></div></>);
}
