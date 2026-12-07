"use server";
import { randomBytes } from "crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong, num } from "@/lib/format";
import { isDay } from "@/lib/travel";

const UUID = /^[0-9a-f-]{36}$/i, KINDS = ["stay", "experience", "transport", "note"], STATUS = ["planned", "pending", "confirmed", "cancelled", "failed"];
const minor = (v: FormDataEntryValue | null) => { const n = num(v); return n === null || n < 0 || n > 1e8 ? null : Math.round(n * 100); };
async function myTrip(fd: FormData) {
  const id = clean(fd.get("trip"), 40); if (!UUID.test(id)) redirect("/plan");
  const back = `/plan/${id}`, p = await requireUser(back);
  const { data } = await db().from("trips").select("id").eq("id", id).eq("user_id", p.id).maybeSingle(); if (!data) redirect("/plan");
  return { p, id, back };
}
const touch = (id: string) => db().from("trips").update({ updated_at: new Date().toISOString() }).eq("id", id);
export async function createTrip(fd: FormData) {
  const p = await requireUser("/plan"), title = clean(fd.get("title"), 100); if (title.length < 2) redirect("/plan?e=title");
  if (!(await allow("trip_new", 20, 3600, p.id))) redirect("/plan?e=rate");
  const { count } = await db().from("trips").select("id", { count: "exact", head: true }).eq("user_id", p.id); if ((count || 0) >= 30) redirect("/plan?e=limit");
  const { data, error } = await db().from("trips").insert({ user_id: p.id, title, destination: clean(fd.get("destination"), 100) || null }).select("id").single();
  if (error || !data) redirect("/plan?e=save"); redirect(`/plan/${data.id}`);
}
export async function updateTrip(fd: FormData) {
  const { id, back } = await myTrip(fd), title = clean(fd.get("title"), 100), a = clean(fd.get("starts"), 10), b = clean(fd.get("ends"), 10), tr = Math.round(num(fd.get("travellers")) || 1);
  if (title.length < 2) redirect(back + "?e=title"); if ((a && !isDay(a)) || (b && !isDay(b)) || (a && b && b < a)) redirect(back + "?e=dates");
  await db().from("trips").update({ title, destination: clean(fd.get("destination"), 100) || null, starts: a || null, ends: b || null, travellers: Math.min(Math.max(tr, 1), 50), budget_minor: minor(fd.get("budget")), updated_at: new Date().toISOString() }).eq("id", id);
  redirect(back + "?ok=1");
}
export async function addItem(fd: FormData) {
  const { p, id, back } = await myTrip(fd), kind = clean(fd.get("kind"), 12), title = clean(fd.get("title"), 140), day = clean(fd.get("day"), 10); let propertyId: string | null = clean(fd.get("property"), 40) || null;
  if (!KINDS.includes(kind) || title.length < 2) redirect(back + "?e=item"); if (day && !isDay(day)) redirect(back + "?e=dates");
  if (!(await allow("trip_item", 60, 3600, p.id))) redirect(back + "?e=rate");
  if (propertyId) { if (!UUID.test(propertyId)) redirect(back + "?e=item"); const { data: pr } = await db().from("properties").select("id").eq("id", propertyId).eq("status", "published").maybeSingle(); if (!pr) redirect(back + "?e=item"); propertyId = pr.id; }
  const { count } = await db().from("trip_items").select("id", { count: "exact", head: true }).eq("trip_id", id); if ((count || 0) >= 100) redirect(back + "?e=limit");
  await db().from("trip_items").insert({ trip_id: id, kind: propertyId ? "stay" : kind, title, day: day || null, property_id: propertyId, est_cost_minor: minor(fd.get("cost")), notes: cleanLong(fd.get("notes"), 300) || null, sort: count || 0 });
  await touch(id); redirect(back + "?ok=1");
}
export async function setItemStatus(fd: FormData) {
  const { id, back } = await myTrip(fd), item = clean(fd.get("item"), 40), st = clean(fd.get("status"), 12); if (!UUID.test(item) || !STATUS.includes(st)) redirect(back + "?e=item");
  await db().from("trip_items").update({ status: st }).eq("id", item).eq("trip_id", id); await touch(id); redirect(back + "?ok=1");
}
export async function deleteItem(fd: FormData) {
  const { id, back } = await myTrip(fd), item = clean(fd.get("item"), 40); if (!UUID.test(item)) redirect(back + "?e=item");
  await db().from("trip_items").delete().eq("id", item).eq("trip_id", id); await touch(id); redirect(back + "?ok=Item removed.");
}
export async function toggleShare(fd: FormData) {
  const { id, back } = await myTrip(fd), { data: t } = await db().from("trips").select("share_token").eq("id", id).maybeSingle();
  await db().from("trips").update({ share_token: t?.share_token ? null : randomBytes(18).toString("hex") }).eq("id", id);
  redirect(back + "?ok=" + encodeURIComponent(t?.share_token ? "Sharing turned off. The old link no longer works." : "Share link created."));
}
export async function deleteTrip(fd: FormData) {
  const { id } = await myTrip(fd); await db().from("trips").delete().eq("id", id); redirect("/plan?ok=Trip deleted.");
}
