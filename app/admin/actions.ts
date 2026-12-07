"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, audit } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong, num, list } from "@/lib/format";
import { notifySupplier, notify } from "@/lib/notify";
import { processRefund, processPendingRefunds } from "@/lib/refunds";
import { canGoLive } from "@/lib/providers/registry";
import { isDay } from "@/lib/travel";
import { GUIDE } from "./guide";

const OPS = ["ops_admin"], SUP = ["ops_admin", "support_agent"], FIN = ["finance_admin"], REF = ["ops_admin", "support_agent", "finance_admin"];
const UUID = /^[0-9a-f-]{36}$/i;
function go(path: string, k: string, v: string): never { const [base, hash] = path.split("#"); redirect(`${base}${base.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}${hash ? "#" + hash : ""}`); }
function fail(path: string, e: string): never { return go(path, "e", e); }
function done(path: string, ok = "1"): never { return go(path, "ok", ok); }
const id36 = (fd: FormData, k = "id", back = "/admin") => { const v = clean(fd.get(k), 40); if (!UUID.test(v)) fail(back, "bad_id"); return v; };
// ---------- suppliers ----------
const SUP_MAP: Record<string, string> = { approve: "approved", more_info: "more_info", reject: "rejected", suspend: "suspended" };
export async function decideSupplier(fd: FormData) {
  const p = await requireStaff("/admin/suppliers", ...OPS), sid = id36(fd, "id", "/admin/suppliers"), back = "/admin/suppliers/" + sid;
  const d = clean(fd.get("decision"), 20), status = SUP_MAP[d], note = cleanLong(fd.get("review_note"), 1000);
  if (!status) fail(back, "bad"); if (status !== "approved" && note.length < 5) fail(back, "note");
  const { data: s } = await db().from("suppliers").select("id,name").eq("id", sid).maybeSingle(); if (!s) fail("/admin/suppliers", "bad_id");
  const { error } = await db().from("suppliers").update({ status, review_note: note || null, reviewed_by: p.id, reviewed_at: new Date().toISOString() }).eq("id", sid); if (error) fail(back, "failed");
  await audit(p.id, "supplier_" + status, sid, { note });
  await notifySupplier(sid, { title: status === "approved" ? "Your Kivora partner account is approved" : status === "more_info" ? "We need more information about your application" : status === "rejected" ? "Your partner application was not approved" : "Your partner account is suspended", body: note || undefined, href: "/partner", email: true });
  done(back);
}
export async function decideDocument(fd: FormData) {
  const p = await requireStaff("/admin/suppliers", ...OPS), did = id36(fd, "id", "/admin/suppliers"), st = clean(fd.get("status"), 10);
  if (!["ok", "rejected", "pending"].includes(st)) fail("/admin/suppliers", "bad");
  const { data: d } = await db().from("supplier_documents").select("supplier_id").eq("id", did).maybeSingle(); if (!d) fail("/admin/suppliers", "bad_id");
  await db().from("supplier_documents").update({ status: st, note: clean(fd.get("note"), 200) || null }).eq("id", did); await audit(p.id, "supplier_document_" + st, did);
  done("/admin/suppliers/" + d.supplier_id);
}

// ---------- properties ----------
export async function decideProperty(fd: FormData) {
  const p = await requireStaff("/admin/properties", ...OPS), pid = id36(fd, "id", "/admin/properties"), back = "/admin/properties/" + pid;
  const d = clean(fd.get("decision"), 10), note = cleanLong(fd.get("review_note"), 1000), status = ({ publish: "published", reject: "rejected", pause: "paused" } as Record<string, string>)[d];
  if (!status) fail(back, "bad"); if (status !== "published" && note.length < 5) fail(back, "note");
  const { data: pr } = await db().from("properties").select("id,name,supplier_id,suppliers(status)").eq("id", pid).maybeSingle(); if (!pr) fail("/admin/properties", "bad_id");
  if (status === "published") {
    if (pr.suppliers?.status !== "approved") fail(back, "supplier");
    const [{ count: rooms }, { count: pics }] = await Promise.all([db().from("room_types").select("id", { count: "exact", head: true }).eq("property_id", pid).eq("active", true), db().from("property_media").select("id", { count: "exact", head: true }).eq("property_id", pid).eq("rights_confirmed", true)]);
    if (!rooms) fail(back, "norooms"); if (!pics) fail(back, "nophotos");
  }
  const { error } = await db().from("properties").update({ status, review_note: note || null, reviewed_by: p.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", pid); if (error) fail(back, "failed");
  await audit(p.id, "property_" + status, pid, { note });
  await notifySupplier(pr.supplier_id, { title: status === "published" ? `${pr.name} is now live` : status === "rejected" ? `${pr.name} needs changes` : `${pr.name} was paused`, body: note || undefined, href: "/partner/properties", email: true });
  done(back);
}
export async function featureAdd(fd: FormData) {
  const p = await requireStaff("/admin/properties", ...OPS), pid = id36(fd, "property_id", "/admin/properties"), back = "/admin/properties/" + pid, a = clean(fd.get("starts"), 10), b = clean(fd.get("ends"), 10);
  if (!isDay(a) || !isDay(b) || b < a) fail(back, "dates");
  const { data: pr } = await db().from("properties").select("status").eq("id", pid).maybeSingle(); if (pr?.status !== "published") fail(back, "notlive");
  const { error } = await db().from("featured_placements").insert({ property_id: pid, starts: a, ends: b, note: clean(fd.get("note"), 200) || null, created_by: p.id }); if (error) fail(back, "failed");
  await audit(p.id, "featured_added", pid, { a, b }); done(back);
}
export async function featureRemove(fd: FormData) {
  const p = await requireStaff("/admin/properties", ...OPS), fid = id36(fd, "id", "/admin/properties"); const { data: f } = await db().from("featured_placements").select("property_id").eq("id", fid).maybeSingle(); if (!f) fail("/admin/properties", "bad_id");
  await db().from("featured_placements").delete().eq("id", fid); await audit(p.id, "featured_removed", f.property_id); done("/admin/properties/" + f.property_id);
}

// ---------- bookings and refunds ----------
export async function adminCancel(fd: FormData) {
  const p = await requireStaff("/admin/bookings", ...SUP), bid = id36(fd, "id", "/admin/bookings"), back = "/admin/bookings/" + bid, reason = cleanLong(fd.get("reason"), 300);
  if (reason.length < 3) fail(back, "note"); if (!(await allow("admin_cancel", 30, 3600, p.id))) fail(back, "rate");
  const { data: b } = await db().from("bookings").select("id,ref,user_id,supplier_id").eq("id", bid).maybeSingle(); if (!b) fail("/admin/bookings", "bad_id");
  const { data, error } = await db().rpc("booking_cancel", { p_booking: bid, p_actor: p.id, p_by: "admin", p_reason: reason });
  if (error || !data?.ok) fail(back, data?.error === "not_cancellable" ? "no_cancel" : "failed");
  await audit(p.id, "booking_cancelled_by_admin", bid, { reason, refund_minor: data.refund_minor });
  let r: { ok: boolean; error?: string } | null = null;
  if (data.refund_minor > 0) { const { data: rf } = await db().from("refunds").select("id").eq("booking_id", bid).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle(); if (rf) r = await processRefund(rf.id); }
  await notify(b.user_id, { title: `Booking ${b.ref} was cancelled by Kivora support`, body: reason, href: "/bookings/" + bid, email: true });
  await notifySupplier(b.supplier_id, { title: `Booking ${b.ref} was cancelled by Kivora`, href: "/partner/bookings" });
  done(back, r && !r.ok ? "Cancelled. The refund is queued but could not be sent yet; retry it from Refunds." : "Booking cancelled.");
}
export async function retryRefund(fd: FormData) {
  const p = await requireStaff("/admin/refunds", ...REF), rid = id36(fd, "id", "/admin/refunds"), back = clean(fd.get("back"), 80).startsWith("/admin/") ? clean(fd.get("back"), 80) : "/admin/refunds";
  if (!(await allow("admin_refund", 60, 3600, p.id))) fail(back, "rate");
  const { data: r } = await db().from("refunds").select("id,status").eq("id", rid).maybeSingle(); if (!r) fail(back, "bad_id");
  if (r.status === "failed") await db().from("refunds").update({ status: "pending" }).eq("id", rid);
  const res = await processRefund(rid); await audit(p.id, res.ok ? "refund_processed" : "refund_retry_failed", rid, { error: res.error });
  if (!res.ok) fail(back, "refund"); done(back, "Refund sent.");
}
export async function processAllRefunds() {
  const p = await requireStaff("/admin/refunds", ...REF); if (!(await allow("admin_refund_all", 10, 3600, p.id))) fail("/admin/refunds", "rate");
  const r = await processPendingRefunds(20); await audit(p.id, "refunds_batch", undefined, r); done("/admin/refunds", `Processed: ${r.ok} sent, ${r.fail} failed.`);
}
export async function bookingNote(fd: FormData) {
  const p = await requireStaff("/admin/bookings", ...SUP), bid = id36(fd, "id", "/admin/bookings"), back = "/admin/bookings/" + bid, note = cleanLong(fd.get("note"), 500); if (note.length < 3) fail(back, "note");
  const { data: b } = await db().from("bookings").select("id").eq("id", bid).maybeSingle(); if (!b) fail("/admin/bookings", "bad_id");
  await db().from("booking_events").insert({ booking_id: bid, kind: "admin_note", actor: "admin", note }); await audit(p.id, "booking_note", bid, { note }); done(back);
}

// ---------- settlements ----------
export async function settlementCreate(fd: FormData) {
  const p = await requireStaff("/admin/settlements", ...FIN), sid = id36(fd, "supplier", "/admin/settlements");
  const { data, error } = await db().rpc("settlement_create", { p_supplier: sid, p_actor: p.id }); if (error || !data?.ok) fail("/admin/settlements", data?.error === "nothing_due" ? "nothing" : "failed");
  await audit(p.id, "settlement_created", data.settlement_id, { supplier: sid, amount_minor: data.amount_minor }); done("/admin/settlements");
}
export async function settlementPaid(fd: FormData) {
  const p = await requireStaff("/admin/settlements", ...FIN), id = id36(fd, "id", "/admin/settlements"), ref = clean(fd.get("paid_ref"), 80); if (ref.length < 4) fail("/admin/settlements", "ref");
  const { data: s } = await db().from("supplier_settlements").select("id,supplier_id,amount_minor,status").eq("id", id).maybeSingle(); if (!s || s.status !== "draft") fail("/admin/settlements", "bad_id");
  const { error } = await db().from("supplier_settlements").update({ status: "paid", paid_ref: ref, paid_at: new Date().toISOString() }).eq("id", id).eq("status", "draft"); if (error) fail("/admin/settlements", "failed");
  await audit(p.id, "settlement_paid", id, { ref, amount_minor: s.amount_minor }); await notifySupplier(s.supplier_id, { title: "A payout was sent to your bank account", body: "Bank reference: " + ref, href: "/partner" }); done("/admin/settlements");
}

// ---------- commission and pro prices ----------
export async function commissionAdd(fd: FormData) {
  const p = await requireStaff("/admin/commission", ...FIN), pct = num(fd.get("percent")), scope = clean(fd.get("scope"), 10), country = clean(fd.get("country"), 2).toUpperCase(), sup = clean(fd.get("supplier_id"), 40);
  if (pct === null || pct < 0 || pct > 50) fail("/admin/commission", "pct");
  const row: Record<string, any> = { percent: pct, note: clean(fd.get("note"), 200) || null };
  if (scope === "country") { if (!/^[A-Z]{2}$/.test(country)) fail("/admin/commission", "country"); row.country = country; }
  else if (scope === "supplier") { if (!UUID.test(sup)) fail("/admin/commission", "supplier"); const { data } = await db().from("suppliers").select("id").eq("id", sup).maybeSingle(); if (!data) fail("/admin/commission", "supplier"); row.supplier_id = sup; }
  else if (scope !== "global") fail("/admin/commission", "bad");
  const { error } = await db().from("commission_rules").insert(row); if (error) fail("/admin/commission", "failed"); await audit(p.id, "commission_rule_added", undefined, row); done("/admin/commission");
}
export async function commissionToggle(fd: FormData) {
  const p = await requireStaff("/admin/commission", ...FIN), id = id36(fd, "id", "/admin/commission"), on = clean(fd.get("on"), 1) === "1";
  await db().from("commission_rules").update({ active: on }).eq("id", id); await audit(p.id, on ? "commission_rule_enabled" : "commission_rule_disabled", id); done("/admin/commission");
}
export async function proPrices(fd: FormData) {
  const p = await requireStaff("/admin/commission", ...FIN), v: Record<string, number> = {};
  for (const m of ["1", "3", "12"]) { const r = num(fd.get("m" + m)); if (r === null || r < 1 || r > 1000000) fail("/admin/commission", "price"); v[m] = Math.round((r as number) * 100); }
  const { error } = await db().from("settings").upsert({ key: "pro_price_minor", value: v, updated_at: new Date().toISOString() }, { onConflict: "key" }); if (error) fail("/admin/commission", "failed");
  await audit(p.id, "pro_prices_set", undefined, v); done("/admin/commission");
}

// ---------- providers and partner links ----------
const PSTAT = ["not_started", "awaiting_credentials", "sandbox", "live", "disabled"];
export async function providerSet(fd: FormData) {
  const p = await requireStaff("/admin/providers", ...OPS), key = clean(fd.get("key"), 40), st = clean(fd.get("status"), 30), en = clean(fd.get("enabled"), 3) === "on";
  const back = "/admin/providers#p-" + key; if (!PSTAT.includes(st)) fail("/admin/providers", "bad");
  const { data: row } = await db().from("provider_connections").select("provider_key").eq("provider_key", key).maybeSingle(); if (!row) fail("/admin/providers", "bad_id");
  if (st === "live") { const names = GUIDE[key]?.env || [], has = names.length > 0 && names.every((n) => (process.env[n] || "").trim() !== ""); if (!canGoLive(key, has)) { await audit(p.id, "provider_live_blocked", key); fail(back, "live"); } }
  const enabled = en && (st === "live" || st === "sandbox");
  await db().from("provider_connections").update({ status: st, enabled, notes: cleanLong(fd.get("notes"), 600) || null, updated_at: new Date().toISOString() }).eq("provider_key", key);
  await audit(p.id, "provider_updated", key, { status: st, enabled }); done(back);
}
export async function providerAdd(fd: FormData) {
  const p = await requireStaff("/admin/providers", ...OPS), key = clean(fd.get("key"), 40).toLowerCase(), label = clean(fd.get("label"), 100), cat = clean(fd.get("category"), 60), route = clean(fd.get("route"), 200);
  if (!/^[a-z0-9_]{2,40}$/.test(key) || !label || !cat || !route) fail("/admin/providers", "fields");
  const markets = list(fd.get("markets"), 20).map((m) => m.toUpperCase().slice(0, 8));
  const { error } = await db().from("provider_connections").insert({ provider_key: key, category: cat, label, route, markets }); if (error) fail("/admin/providers", error.code === "23505" ? "dup" : "failed");
  await audit(p.id, "provider_added", key); done("/admin/providers");
}
const PH = new Set(["{q}", "{in}", "{out}", "{adults}"]), KINDS = ["stay", "flight", "bus", "train", "experience", "car", "transfer"];
export async function linkSave(fd: FormData) {
  const p = await requireStaff("/admin/providers", ...OPS), id = clean(fd.get("id"), 40), tpl = clean(fd.get("url_template"), 600), label = clean(fd.get("label"), 80), kind = clean(fd.get("kind"), 20);
  const back = "/admin/providers#links"; if (!label || !KINDS.includes(kind)) fail(back, "fields"); if (id && !UUID.test(id)) fail(back, "bad_id");
  const bad = (tpl.match(/\{[^}]*\}/g) || []).some((x) => !PH.has(x)); let ok = false; try { ok = new URL(tpl.replace(/\{[a-z]+\}/g, "x")).protocol === "https:"; } catch { ok = false; }
  if (!tpl.startsWith("https://") || !ok || bad) fail(back, "url");
  const row = { kind, label, note: clean(fd.get("note"), 200) || null, url_template: tpl, is_affiliate: clean(fd.get("is_affiliate"), 3) === "on" };
  const { error } = id ? await db().from("partner_links").update(row).eq("id", id) : await db().from("partner_links").insert({ ...row, active: false }); if (error) fail(back, "failed");
  await audit(p.id, id ? "partner_link_updated" : "partner_link_added", id || undefined, { label, tpl }); done(back);
}
export async function linkToggle(fd: FormData) {
  const p = await requireStaff("/admin/providers", ...OPS), id = id36(fd, "id", "/admin/providers"), on = clean(fd.get("on"), 1) === "1";
  await db().from("partner_links").update({ active: on }).eq("id", id); await audit(p.id, on ? "partner_link_activated" : "partner_link_deactivated", id); done("/admin/providers#links");
}
export async function linkDelete(fd: FormData) {
  const p = await requireStaff("/admin/providers", ...OPS), id = id36(fd, "id", "/admin/providers");
  await db().from("partner_links").delete().eq("id", id); await audit(p.id, "partner_link_deleted", id); done("/admin/providers#links");
}

// ---------- reviews ----------
export async function reviewSet(fd: FormData) {
  const p = await requireStaff("/admin/reviews", ...SUP), id = id36(fd, "id", "/admin/reviews"), st = clean(fd.get("status"), 10);
  if (!["hidden", "visible"].includes(st)) fail("/admin/reviews", "bad"); await db().from("reviews").update({ status: st }).eq("id", id); await audit(p.id, "review_" + st, id); done("/admin/reviews");
}
export async function reportResolve(fd: FormData) {
  const p = await requireStaff("/admin/reviews", ...SUP), id = id36(fd, "id", "/admin/reviews"); await db().from("review_reports").update({ status: "resolved" }).eq("id", id); await audit(p.id, "review_report_resolved", id); done("/admin/reviews");
}

// ---------- users ----------
const ROLES = ["super_admin", "ops_admin", "finance_admin", "content_editor", "support_agent"];
export async function roleSet(fd: FormData) {
  const p = await requireStaff("/admin/users", "super_admin"), uid = id36(fd, "user_id", "/admin/users"), role = clean(fd.get("role"), 20), grant = clean(fd.get("op"), 6) === "grant", back = "/admin/users?q=" + encodeURIComponent(clean(fd.get("q"), 80));
  if (!ROLES.includes(role)) fail(back, "bad"); if (!(await allow("admin_roles", 30, 3600, p.id))) fail(back, "rate");
  if (!grant && role === "super_admin" && uid === p.id) fail(back, "self");
  const { data: u } = await db().from("profiles").select("id").eq("id", uid).maybeSingle(); if (!u) fail(back, "bad_id");
  if (grant) { const { error } = await db().from("user_roles").upsert({ user_id: uid, role, granted_by: p.id }, { onConflict: "user_id,role" }); if (error) fail(back, "failed"); }
  else await db().from("user_roles").delete().eq("user_id", uid).eq("role", role);
  await audit(p.id, grant ? "role_granted" : "role_revoked", uid, { role }); done(back);
}
export async function suspendUser(fd: FormData) {
  const p = await requireStaff("/admin/users", "super_admin"), uid = id36(fd, "user_id", "/admin/users"), on = clean(fd.get("on"), 1) === "1", back = "/admin/users?q=" + encodeURIComponent(clean(fd.get("q"), 80));
  if (uid === p.id) fail(back, "self"); const { error } = await db().from("profiles").update({ suspended: on }).eq("id", uid); if (error) fail(back, "failed");
  await audit(p.id, on ? "user_suspended" : "user_unsuspended", uid); done(back);
}
