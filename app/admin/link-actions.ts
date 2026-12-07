"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, audit } from "@/lib/session";
import { clean } from "@/lib/format";
import { uploadImage } from "@/lib/media";
import { KINDS } from "@/lib/kinds";
import { DESTINATIONS } from "@/lib/destinations";
const UUID = /^[0-9a-f-]{36}$/i, PH = new Set(["{q}", "{in}", "{out}", "{adults}", "{children}"]), BACK = "/admin/links";
const go = (q: string) => redirect(`${BACK}?${q}#form`);
/** Adds or edits one affiliate/partner/official link. Any company, any kind. The link is https only and only known placeholders are allowed. */
export async function saveLink(fd: FormData) {
  const p = await requireStaff(BACK, "ops_admin", "content_editor"), id = clean(fd.get("id"), 40), kind = clean(fd.get("kind"), 20), label = clean(fd.get("label"), 80), url = clean(fd.get("url_template"), 800);
  const dest = clean(fd.get("destination"), 40), note = clean(fd.get("note"), 240) || null, cta = clean(fd.get("cta"), 30) || null;
  if (!label || !KINDS.some((k) => k.key === kind)) go("e=fields"); if (id && !UUID.test(id)) go("e=bad_id"); if (dest && !DESTINATIONS.some((d) => d.slug === dest)) go("e=dest");
  let ok = false; try { ok = new URL(url.replace(/\{[a-z]+\}/g, "x")).protocol === "https:"; } catch { ok = false; }
  if (!url.startsWith("https://") || !ok || (url.match(/\{[^}]*\}/g) || []).some((x) => !PH.has(x))) go("e=url");
  const row: Record<string, any> = { kind, label, note, cta, url_template: url, is_affiliate: clean(fd.get("is_affiliate"), 3) === "on", destination: dest || null };
  const f = fd.get("image"); if (f instanceof File && f.size > 0) { const u = await uploadImage(f, "links"); if (u.error || !u.path) go("e=image"); row.image_path = u.path; }
  const { error } = id ? await db().from("partner_links").update(row).eq("id", id) : await db().from("partner_links").insert({ ...row, active: true, sort: 50 });
  if (error) { console.error("[saveLink]", error.message); go("e=failed"); }
  await audit(p.id, id ? "link_updated" : "link_added", id || undefined, { kind, label }); redirect(`${BACK}?ok=1`);
}
export async function toggleLink(fd: FormData) { const p = await requireStaff(BACK, "ops_admin", "content_editor"), id = clean(fd.get("id"), 40); if (!UUID.test(id)) redirect(BACK); await db().from("partner_links").update({ active: clean(fd.get("on"), 1) === "1" }).eq("id", id); await audit(p.id, "link_toggled", id); redirect(`${BACK}?ok=1`); }
export async function deleteLink(fd: FormData) { const p = await requireStaff(BACK, "ops_admin", "content_editor"), id = clean(fd.get("id"), 40); if (!UUID.test(id)) redirect(BACK); await db().from("partner_links").delete().eq("id", id); await audit(p.id, "link_deleted", id); redirect(`${BACK}?ok=1`); }
