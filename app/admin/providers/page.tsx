import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { canGoLive, adapterFor } from "@/lib/providers/registry";
import { dateFmt } from "@/lib/format";
import AdminNav from "@/components/AdminNav";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { providerSet, providerAdd, linkSave, linkToggle, linkDelete } from "../actions";
import { errMsg } from "../msg";
import { GUIDE } from "../guide";
export const metadata = { title: "Providers and go-live", robots: { index: false } };
export const dynamic = "force-dynamic";
const STATUS: [string, string][] = [["not_started", "Not started"], ["awaiting_credentials", "Awaiting credentials"], ["sandbox", "Sandbox (testing)"], ["live", "Live"], ["disabled", "Disabled"]];
const KINDS = ["stay", "flight", "bus", "train", "experience", "car", "transfer"];
const EXAMPLE = "https://example-partner.com/search?q={q}&checkin={in}&checkout={out}&adults={adults}";
export default async function Providers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/providers", "ops_admin"), sp = await searchParams, since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: conns }, { data: links }] = await Promise.all([db().from("provider_connections").select("*").order("category").order("label"), db().from("partner_links").select("*").order("created_at")]);
  const clicks: Record<string, number> = {};
  for (let from = 0; from < 100000; from += 1000) { const { data } = await db().from("partner_clicks").select("id,link_id").gte("created_at", since).order("id").range(from, from + 999); for (const c of data || []) if (c.link_id) clicks[c.link_id] = (clicks[c.link_id] || 0) + 1; if (!data || data.length < 1000) break; }
  const have = new Set((conns || []).map((c: any) => c.provider_key)), missing = Object.keys(GUIDE).filter((k) => !have.has(k));
  const blocked = (key: string) => {
    const g = GUIDE[key], names = g?.env || [], set = names.map((n) => [n, (process.env[n] || "").trim() !== ""] as const), has = names.length > 0 && set.every(([, ok]) => ok);
    let why = ""; if (!canGoLive(key, has)) { const r: string[] = []; if (!adapterFor(key)) r.push("no adapter for this provider exists in the code yet"); if (!names.length) r.push("no credentials are defined for it"); else if (!has) r.push("missing environment variables: " + set.filter(([, ok]) => !ok).map(([n]) => n).join(", ")); why = "Cannot go live: " + r.join("; ") + "."; }
    return { set, why };
  };
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Providers and go-live</h1><div className="mt-2"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <p className="mt-2 text-sm text-muted">A provider can be set to Live only when code for it exists AND every credential below is set in the server environment. Nothing here sells or shows live inventory from a provider until then. Credential values are never shown, only whether each name is set.</p>
    <div className="mt-4 space-y-4">{(conns || []).map((c: any) => { const g = GUIDE[c.provider_key], b = blocked(c.provider_key); return (
      <div key={c.provider_key} id={"p-" + c.provider_key} className="card p-4 text-sm"><p className="flex flex-wrap items-center justify-between gap-2"><span className="text-base font-bold">{c.label}</span><span className={`chip ${c.status === "live" ? "chip-ok" : c.status === "disabled" ? "chip-bad" : "chip-warn"}`}>{STATUS.find((s) => s[0] === c.status)?.[1] || c.status}{c.enabled ? " · enabled" : ""}</span></p>
        <p className="text-muted">{c.category} · {c.route}{c.markets?.length ? " · " + c.markets.join(", ") : ""}</p>
        <p className="text-xs text-muted">Last health check: {c.last_health_at ? dateFmt(c.last_health_at, "Asia/Kolkata") : "never"}{c.last_error && <span className="text-red-700"> · Last error: {c.last_error}</span>}</p>
        {g ? <details className="mt-2"><summary className="cursor-pointer font-semibold">Go-live guide: {g.name}</summary><div className="mt-2 space-y-1">
          <p><b>Status:</b> {g.status}</p><p><b>Type:</b> {g.kind}</p><p><b>Sign up:</b> <a className="underline break-all" href={g.url} target="_blank" rel="noopener noreferrer">{g.url}</a></p><p><b>What to register:</b> {g.register}</p><p><b>Documents:</b> {g.docs}</p><p><b>Typical timeline:</b> {g.timeline}</p>
          <p><b>Environment variables:</b> {g.env.length ? "" : "none defined"}</p>{g.env.length > 0 && <ul className="ml-5 list-disc">{b.set.map(([n, ok]) => <li key={n}><code>{n}</code> {ok ? <span className="text-green-700">✓ set</span> : <span className="text-red-700">✗ missing</span>}</li>)}</ul>}</div></details> : <p className="mt-2 text-muted">No guide for this key yet.</p>}
        {b.why && <p className="notice notice-warn mt-2">{b.why}</p>}
        <form action={providerSet} className="mt-3 grid gap-2"><input type="hidden" name="key" value={c.provider_key} />
          <label className="label" htmlFor={"s-" + c.provider_key}>Status</label><select id={"s-" + c.provider_key} name="status" className="input" defaultValue={c.status}>{STATUS.map(([k, v]) => <option key={k} value={k} disabled={k === "live" && !!b.why}>{v}{k === "live" && b.why ? " (blocked)" : ""}</option>)}</select>
          <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={c.enabled} /> Enabled (only takes effect in Sandbox or Live)</label>
          <label className="label" htmlFor={"n-" + c.provider_key}>Notes (internal: application dates, contacts, test results)</label><textarea id={"n-" + c.provider_key} name="notes" className="input" maxLength={600} defaultValue={c.notes || ""} /><Submit className="btn btn-dark btn-sm" pending="Saving...">Save</Submit></form></div>); })}
      {!conns?.length && <p className="card p-4 text-muted">No providers yet.</p>}</div>
    {missing.length > 0 && <><h2 className="mt-6 text-xl">Known providers not added yet</h2><div className="mt-2 space-y-2">{missing.map((k) => <form key={k} action={providerAdd} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><input type="hidden" name="key" value={k} /><input type="hidden" name="label" value={GUIDE[k].name} /><input type="hidden" name="category" value={GUIDE[k].kind.slice(0, 60)} /><input type="hidden" name="route" value="Not started" /><span><b>{GUIDE[k].name}</b><span className="block text-xs text-muted">{GUIDE[k].kind}</span></span><Submit className="btn btn-line btn-sm" pending="Adding...">Add to list</Submit></form>)}</div></>}
    <form action={providerAdd} className="card mt-4 grid gap-2 p-4 sm:grid-cols-2"><h2 className="text-xl sm:col-span-2">Add provider</h2>
      <div><label className="label" htmlFor="ak">Key (lowercase, no spaces)</label><input id="ak" name="key" className="input" required maxLength={40} placeholder="hotelogix" /></div><div><label className="label" htmlFor="al">Name</label><input id="al" name="label" className="input" required maxLength={100} /></div>
      <div><label className="label" htmlFor="ac">Category</label><input id="ac" name="category" className="input" required maxLength={60} placeholder="Hotel wholesale" /></div><div><label className="label" htmlFor="ar">Route</label><input id="ar" name="route" className="input" required maxLength={200} placeholder="Wholesale, affiliate, channel manager..." /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="am">Markets (comma separated, optional)</label><input id="am" name="markets" className="input" placeholder="IN, LK" /></div><Submit className="btn btn-dark" pending="Adding...">Add provider (starts as Not started)</Submit></form>
    <h2 id="links" className="mt-8 text-xl">Partner links</h2>
    <p className="text-sm text-muted">Outbound links shown to users (official sites or affiliate links). New links start inactive. Use https only. Placeholders allowed: {"{q} {in} {out} {adults}"}. Example shape, a hint only: <code className="break-all">{EXAMPLE}</code>. Copy the real format from your affiliate dashboard and test it before turning a link on. Mark affiliate links honestly so users are told.</p>
    <div className="mt-3 space-y-3">{(links || []).map((l: any) => <div key={l.id} className="card p-3 text-sm"><p className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">{l.label} <span className="chip ml-1">{l.kind}</span> {l.is_affiliate && <span className="chip">Affiliate</span>} {l.active ? <span className="chip chip-ok">Active</span> : <span className="chip">Off</span>}</span><span className="text-muted">{clicks[l.id] || 0} clicks (30 days)</span></p>
      <details className="mt-2"><summary className="cursor-pointer font-semibold">Edit</summary><form action={linkSave} className="mt-2 grid gap-2"><input type="hidden" name="id" value={l.id} />
        <input name="label" defaultValue={l.label} className="input" required maxLength={80} aria-label="Label" /><select name="kind" defaultValue={l.kind} className="input" aria-label="Kind">{KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select>
        <input name="url_template" defaultValue={l.url_template} className="input" required maxLength={600} aria-label="URL template" /><input name="note" defaultValue={l.note || ""} className="input" maxLength={200} placeholder="Note" aria-label="Note" />
        <label className="flex items-center gap-2"><input type="checkbox" name="is_affiliate" defaultChecked={l.is_affiliate} /> Affiliate link (we may earn a commission)</label><Submit className="btn btn-dark btn-sm" pending="Saving...">Save link</Submit></form></details>
      <div className="mt-2 flex flex-wrap gap-2"><form action={linkToggle}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="on" value={l.active ? "0" : "1"} /><Submit className="btn btn-line btn-sm" pending="Saving...">{l.active ? "Turn off" : "Turn on"}</Submit></form><form action={linkDelete}><input type="hidden" name="id" value={l.id} /><Submit className="btn btn-line btn-sm" pending="Deleting...">Delete</Submit></form></div></div>)}
      {!links?.length && <p className="card p-3 text-muted">No partner links.</p>}</div>
    <form action={linkSave} className="card mt-3 grid gap-2 p-4"><h3 className="text-lg">Add partner link</h3><input name="label" className="input" required maxLength={80} placeholder="Label, e.g. Search stays on Partner X" aria-label="Label" /><select name="kind" defaultValue="stay" className="input" aria-label="Kind">{KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select>
      <input name="url_template" className="input" required maxLength={600} placeholder="https://..." aria-label="URL template" /><input name="note" className="input" maxLength={200} placeholder="Note (internal)" aria-label="Note" />
      <label className="flex items-center gap-2"><input type="checkbox" name="is_affiliate" defaultChecked /> Affiliate link (we may earn a commission)</label><Submit className="btn btn-dark" pending="Adding...">Add link (inactive)</Submit></form></div></>);
}
