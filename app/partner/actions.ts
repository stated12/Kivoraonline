"use server";
import { redirect as rd } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, requireSupplier, mySuppliers, myProperty, audit } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong, num, slugify, randomSuffix, isPhone, normPhone } from "@/lib/format";
import { SUPPLIER_KINDS, DOC_KINDS, PROPERTY_TYPES, POLICIES, MEALS, AMENITIES, AGREEMENT_VERSION, todayIST, addDays, isDay, nightsBetween } from "@/lib/travel";
import { uploadImage, uploadPrivate } from "@/lib/media";
import { notify } from "@/lib/notify";
import { processRefund } from "@/lib/refunds";
const redirect = (u: string): never => rd(u.replace(/ /g, "%20"));
const UUID = /^[0-9a-f-]{36}$/i, P = "/partner/properties/";
const has = (pairs: readonly (readonly string[])[], v: string) => pairs.some((p) => p[0] === v);
async function notifyStaff(title: string, href: string) { const { data } = await db().from("user_roles").select("user_id").in("role", ["super_admin", "admin"]); await Promise.all((data || []).map((r: any) => notify(r.user_id, { title, href }))); }
async function ownProp(supId: string, id: string) { if (!UUID.test(id)) redirect("/partner/properties"); const p = await myProperty(supId, id); if (!p) redirect("/partner/properties"); return p; }
async function ownRoom(propId: string, id: string) { const { data } = UUID.test(id) ? await db().from("room_types").select("*").eq("id", id).eq("property_id", propId).maybeSingle() : { data: null }; return data; }
async function ownBooking(supId: string, id: string) { const { data } = UUID.test(id) ? await db().from("bookings").select("*").eq("id", id).eq("supplier_id", supId).maybeSingle() : { data: null }; if (!data) redirect("/partner/bookings?e=nf"); return data; }
async function pendingRefund(bid: string) { const { data: r } = await db().from("refunds").select("id").eq("booking_id", bid).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle(); if (r) await processRefund(r.id); }

export async function applySupplier(fd: FormData) {
  const p = await requireUser("/partner/apply"); const A = "/partner/apply";
  if ((await mySuppliers(p.id)).length) redirect("/partner/portal");
  if (!(await allow("apply", 5, 3600, p.id))) redirect(A + "?e=rate");
  if (!p.verified) redirect(A + "?e=verify");
  const kind = clean(fd.get("kind"), 30), name = clean(fd.get("name"), 120), legal = clean(fd.get("legal_name"), 160), address = clean(fd.get("address"), 240), city = clean(fd.get("city"), 80), cn = clean(fd.get("contact_name"), 100), cp = clean(fd.get("contact_phone"), 20), ce = clean(fd.get("contact_email"), 160).toLowerCase();
  if (!has(SUPPLIER_KINDS, kind) || !name || !legal || !address || !city || !cn) redirect(A + "?e=missing");
  if (!isPhone(cp)) redirect(A + "?e=phone"); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ce)) redirect(A + "?e=email");
  if (!fd.get("agree")) redirect(A + "?e=agree");
  const { data: s, error } = await db().from("suppliers").insert({ owner_id: p.id, kind, name, legal_name: legal, address, city, state: clean(fd.get("state"), 80) || null, country: "IN", tax_id: clean(fd.get("tax_id"), 40) || null, contact_name: cn, contact_phone: normPhone(cp), contact_email: ce, website: clean(fd.get("website"), 200) || null, licence_note: cleanLong(fd.get("licence_note"), 500) || null, status: "submitted" }).select("id").single();
  if (error || !s) redirect(A + "?e=failed");
  const m = await db().from("supplier_members").insert({ supplier_id: s.id, user_id: p.id, role: "owner" });
  if (m.error) { await db().from("suppliers").delete().eq("id", s.id); redirect(A + "?e=failed"); }
  await db().from("supplier_agreements").insert({ supplier_id: s.id, version: AGREEMENT_VERSION, accepted_by: p.id, terms: { version: AGREEMENT_VERSION } });
  await audit(p.id, "supplier_applied", s.id, { kind, city });
  await notify(p.id, { title: "We received your host application", body: "Upload your documents so we can review it.", href: "/partner/documents" });
  await notifyStaff(`New host application: ${name}`, "/admin/suppliers");
  redirect("/partner/documents?ok=Application submitted. Please upload your documents.");
}
export async function uploadDoc(fd: FormData) {
  const { p, sup } = await requireSupplier("/partner/documents"); const D = "/partner/documents"; const kind = clean(fd.get("kind"), 40);
  if (!has(DOC_KINDS, kind)) redirect(D + "?e=kind");
  if (!(await allow("doc", 20, 3600, p.id))) redirect(D + "?e=rate");
  const { count } = await db().from("supplier_documents").select("id", { count: "exact", head: true }).eq("supplier_id", sup.id); if ((count || 0) >= 30) redirect(D + "?e=many");
  const u = await uploadPrivate(fd.get("file"), "suppliers/" + sup.id); if (!u.path) redirect(D + "?e=" + (u.error ? "file" : "nofile"));
  await db().from("supplier_documents").insert({ supplier_id: sup.id, kind, path: u.path, uploaded_by: p.id });
  await audit(p.id, "supplier_doc_uploaded", sup.id, { kind }); redirect(D + "?ok=1");
}
export async function createProperty(fd: FormData) {
  const { p, sup, approved } = await requireSupplier("/partner/properties"); const L = "/partner/properties";
  if (!approved) redirect(L + "?e=unapproved");
  const name = clean(fd.get("name"), 120), city = clean(fd.get("city"), 80), address = clean(fd.get("address"), 240), type = clean(fd.get("type"), 20);
  if (!name || !city || !address || !has(PROPERTY_TYPES, type)) redirect(L + "?e=missing");
  if (!(await allow("newprop", 10, 3600, p.id))) redirect(L + "?e=rate");
  const { data, error } = await db().from("properties").insert({ supplier_id: sup.id, slug: `${slugify(name + " " + city) || "stay"}-${randomSuffix()}`, name, type, address, city, state: clean(fd.get("state"), 80) || null, status: "draft" }).select("id").single();
  if (error || !data) redirect(L + "?e=failed");
  await audit(p.id, "property_created", data.id); redirect(P + data.id);
}
export async function saveProperty(fd: FormData) {
  const id = clean(fd.get("id"), 40), { p, sup } = await requireSupplier(P + id); await ownProp(sup.id, id);
  const type = clean(fd.get("type"), 20), mode = clean(fd.get("booking_mode"), 10), pol = clean(fd.get("cancel_policy"), 20), tax = num(fd.get("tax_percent")) ?? 0, lat = num(fd.get("lat")), lng = num(fd.get("lng")), t = (k: string, d: string) => { const v = clean(fd.get(k), 5); return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d; };
  const name = clean(fd.get("name"), 120), city = clean(fd.get("city"), 80), address = clean(fd.get("address"), 240), phone = clean(fd.get("phone"), 20);
  if (!name || !city || !address || !has(PROPERTY_TYPES, type) || !["instant", "request"].includes(mode) || !has(POLICIES, pol)) redirect(P + id + "?e=missing");
  if (tax < 0 || tax > 40 || (lat !== null && Math.abs(lat) > 90) || (lng !== null && Math.abs(lng) > 180) || (phone && !isPhone(phone))) redirect(P + id + "?e=values");
  const { error } = await db().from("properties").update({ name, type, description: cleanLong(fd.get("description"), 3000) || null, address, city, state: clean(fd.get("state"), 80) || null, lat, lng, phone: phone ? normPhone(phone) : null, checkin_time: t("checkin_time", "14:00"), checkout_time: t("checkout_time", "11:00"), tax_percent: tax, booking_mode: mode, cancel_policy: pol, child_policy: cleanLong(fd.get("child_policy"), 600) || null, house_rules: cleanLong(fd.get("house_rules"), 1500) || null, amenities: fd.getAll("amenities").map(String).filter((a) => AMENITIES.includes(a)), direct_deal: clean(fd.get("direct_deal"), 160) || null, direct_deal_terms: cleanLong(fd.get("direct_deal_terms"), 600) || null, updated_at: new Date().toISOString() }).eq("id", id).eq("supplier_id", sup.id);
  if (error) redirect(P + id + "?e=failed"); await audit(p.id, "property_saved", id); redirect(P + id + "?ok=1");
}
export async function addPhoto(fd: FormData) {
  const id = clean(fd.get("id"), 40), { p, sup } = await requireSupplier(P + id); await ownProp(sup.id, id);
  if (!fd.get("rights")) redirect(P + id + "?e=rights");
  const { count } = await db().from("property_media").select("id", { count: "exact", head: true }).eq("property_id", id); if ((count || 0) >= 20) redirect(P + id + "?e=photos");
  if (!(await allow("photo", 40, 3600, p.id))) redirect(P + id + "?e=rate");
  const u = await uploadImage(fd.get("image"), "properties/" + id); if (!u.path) redirect(P + id + "?e=" + (u.error ? "image" : "noimage"));
  await db().from("property_media").insert({ property_id: id, path: u.path, alt: clean(fd.get("alt"), 160) || null, rights_confirmed: true, sort: count || 0 });
  await audit(p.id, "photo_added", id); redirect(P + id + "?ok=1");
}
export async function delPhoto(fd: FormData) {
  const id = clean(fd.get("id"), 40), { p, sup } = await requireSupplier(P + id); await ownProp(sup.id, id); const m = clean(fd.get("media"), 40);
  if (UUID.test(m)) await db().from("property_media").delete().eq("id", m).eq("property_id", id); await audit(p.id, "photo_deleted", id, { m }); redirect(P + id + "?ok=1");
}
export async function saveRoom(fd: FormData) {
  const id = clean(fd.get("id"), 40), { sup } = await requireSupplier(P + id); await ownProp(sup.id, id); const rid = clean(fd.get("room"), 40);
  const name = clean(fd.get("name"), 100), adults = Math.round(num(fd.get("max_adults")) || 0), guests = Math.round(num(fd.get("max_guests")) || 0), units = Math.round(num(fd.get("units")) || 0), size = num(fd.get("size_sqm"));
  if (!name || adults < 1 || adults > 12 || guests < adults || guests > 20 || units < 1 || units > 500 || (size !== null && (size < 1 || size > 5000))) redirect(P + id + "?e=room");
  const row = { name, description: cleanLong(fd.get("description"), 800) || null, max_adults: adults, max_guests: guests, beds: clean(fd.get("beds"), 100) || null, size_sqm: size === null ? null : Math.round(size), units, active: !!fd.get("active") };
  if (rid) { if (!(await ownRoom(id, rid))) redirect(P + id + "?e=failed"); await db().from("room_types").update(row).eq("id", rid).eq("property_id", id); }
  else { const { count } = await db().from("room_types").select("id", { count: "exact", head: true }).eq("property_id", id); if ((count || 0) >= 30) redirect(P + id + "?e=many"); await db().from("room_types").insert({ ...row, property_id: id }); }
  redirect(P + id + "?ok=1");
}
export async function delRoom(fd: FormData) {
  const id = clean(fd.get("id"), 40), { sup } = await requireSupplier(P + id); await ownProp(sup.id, id); const rid = clean(fd.get("room"), 40);
  if (!(await ownRoom(id, rid))) redirect(P + id + "?e=failed");
  const { error } = await db().from("room_types").delete().eq("id", rid).eq("property_id", id);
  if (error) { await db().from("room_types").update({ active: false }).eq("id", rid).eq("property_id", id); redirect(P + id + "?ok=This room has bookings, so it was switched off instead of deleted."); }
  redirect(P + id + "?ok=1");
}
export async function saveRatePlan(fd: FormData) {
  const id = clean(fd.get("id"), 40), { sup } = await requireSupplier(P + id); await ownProp(sup.id, id); const rid = clean(fd.get("room"), 40), plan = clean(fd.get("plan"), 40), name = clean(fd.get("name"), 100), meal = clean(fd.get("meal_plan"), 20), pol = clean(fd.get("cancel_policy"), 20);
  if (!(await ownRoom(id, rid)) || !name || !has(MEALS, meal) || (pol && !has(POLICIES, pol))) redirect(P + id + "?e=plan");
  const row = { name, meal_plan: meal, cancel_policy: pol || null, active: fd.get("active") !== null || !plan };
  if (plan) { if (!UUID.test(plan)) redirect(P + id + "?e=plan"); await db().from("rate_plans").update(row).eq("id", plan).eq("room_type_id", rid); } else await db().from("rate_plans").insert({ ...row, room_type_id: rid });
  redirect(P + id + "?ok=1");
}
export async function delRatePlan(fd: FormData) {
  const id = clean(fd.get("id"), 40), { sup } = await requireSupplier(P + id); await ownProp(sup.id, id); const rid = clean(fd.get("room"), 40), plan = clean(fd.get("plan"), 40);
  if (!(await ownRoom(id, rid)) || !UUID.test(plan)) redirect(P + id + "?e=failed");
  const { error } = await db().from("rate_plans").delete().eq("id", plan).eq("room_type_id", rid);
  if (error) { await db().from("rate_plans").update({ active: false }).eq("id", plan).eq("room_type_id", rid); redirect(P + id + "?ok=This rate plan has bookings, so it was switched off instead of deleted."); }
  redirect(P + id + "?ok=1");
}
export async function submitProperty(fd: FormData) {
  const id = clean(fd.get("id"), 40), { p, sup, approved } = await requireSupplier(P + id), pr = await ownProp(sup.id, id);
  if (!approved) redirect(P + id + "?e=unapproved"); if (!["draft", "rejected"].includes(pr.status)) redirect(P + id + "?e=status");
  const { count: ph } = await db().from("property_media").select("id", { count: "exact", head: true }).eq("property_id", id).eq("rights_confirmed", true);
  const { data: rooms } = await db().from("room_types").select("id").eq("property_id", id).eq("active", true);
  const { count: pl } = (rooms || []).length ? await db().from("rate_plans").select("id", { count: "exact", head: true }).in("room_type_id", rooms.map((r: any) => r.id)).eq("active", true) : { count: 0 };
  if (!ph || !pl) redirect(P + id + "?e=incomplete");
  await db().from("properties").update({ status: "submitted", review_note: null, updated_at: new Date().toISOString() }).eq("id", id).eq("supplier_id", sup.id);
  await audit(p.id, "property_submitted", id); await notifyStaff(`Property submitted: ${pr.name}`, "/admin/properties"); redirect(P + id + "?ok=Submitted for review.");
}
export async function setPause(fd: FormData) {
  const id = clean(fd.get("id"), 40), { p, sup } = await requireSupplier(P + id), pr = await ownProp(sup.id, id);
  if (pr.status === "published") await db().from("properties").update({ status: "paused" }).eq("id", id).eq("supplier_id", sup.id);
  else if (pr.status === "paused" && !pr.review_note) await db().from("properties").update({ status: "published" }).eq("id", id).eq("supplier_id", sup.id);
  else redirect(P + id + "?e=paused");
  await audit(p.id, "property_pause_toggled", id, { from: pr.status }); redirect(P + id + "?ok=1");
}
export async function saveRates(fd: FormData) {
  const id = clean(fd.get("id"), 40), R = P + id + "/rates", { p, sup } = await requireSupplier(R), pr = await ownProp(sup.id, id);
  const { data: rooms } = await db().from("room_types").select("id,units").eq("property_id", pr.id);
  const { data: plan } = UUID.test(clean(fd.get("plan"), 40)) && rooms?.length ? await db().from("rate_plans").select("id,room_type_id").eq("id", clean(fd.get("plan"), 40)).in("room_type_id", rooms.map((r: any) => r.id)).maybeSingle() : { data: null };
  if (!plan) redirect(R + "?e=plan"); const room = rooms.find((r: any) => r.id === plan.room_type_id);
  const start = clean(fd.get("start"), 10), end = clean(fd.get("end"), 10); if (!isDay(start) || !isDay(end) || end < start || start < todayIST()) redirect(R + `?rp=${plan.id}&e=dates`);
  const n = nightsBetween(start, end) + 1; if (n > 366) redirect(R + `?rp=${plan.id}&e=range`);
  const wd = fd.getAll("wd").map(Number).filter((x) => x >= 0 && x <= 6), days: string[] = [];
  for (let i = 0; i < n; i++) { const d = addDays(start, i); if (!wd.length || wd.includes(new Date(d + "T12:00:00Z").getUTCDay())) days.push(d); }
  const closed = !!fd.get("closed"), price = num(fd.get("price")), total = num(fd.get("total")), min = Math.min(30, Math.max(1, Math.round(num(fd.get("min_stay")) || 1)));
  if ((price === null && !closed) || (price !== null && (price < 0 || price > 1000000)) || (total !== null && (total < 0 || total > 500))) redirect(R + `?rp=${plan.id}&e=values`);
  const { data: ex } = await db().from("rates").select("day,price_minor").eq("rate_plan_id", plan.id).gte("day", start).lte("day", end); const exp = new Map<string, number>((ex || []).map((r: any) => [r.day, r.price_minor]));
  const now = new Date().toISOString(), rows = days.map((d) => ({ rate_plan_id: plan.id, day: d, price_minor: price !== null ? Math.round(price * 100) : exp.get(d) ?? 0, min_stay: min, closed, updated_at: now }));
  if (rows.length) { const r1 = await db().from("rates").upsert(rows, { onConflict: "rate_plan_id,day" }); if (r1.error) redirect(R + `?rp=${plan.id}&e=failed`); }
  const { data: iv } = await db().from("inventory").select("day,booked").eq("room_type_id", room.id).gte("day", start).lte("day", end); const inv = new Map<string, number>((iv || []).map((r: any) => [r.day, r.booked]));
  const irows = days.filter((d) => total !== null || !inv.has(d)).map((d) => ({ room_type_id: room.id, day: d, total: total === null ? room.units : Math.max(Math.round(total), inv.get(d) || 0), updated_at: now }));
  if (irows.length) { const r2 = await db().from("inventory").upsert(irows, { onConflict: "room_type_id,day" }); if (r2.error) redirect(R + `?rp=${plan.id}&e=failed`); }
  await audit(p.id, "rates_saved", id, { plan: plan.id, start, end, days: days.length }); redirect(R + `?rp=${plan.id}&ok=${days.length} day(s) updated.`);
}
export async function acceptBooking(fd: FormData) {
  const { p, sup } = await requireSupplier("/partner/bookings"), b = await ownBooking(sup.id, clean(fd.get("id"), 40));
  const { data } = await db().rpc("booking_supplier_decide", { p_booking: b.id, p_actor: p.id, p_accept: true, p_reason: null }); if (!data?.ok) redirect("/partner/bookings?e=state");
  await audit(p.id, "booking_accepted", b.id); await notify(b.user_id, { title: `Booking ${b.ref} is confirmed`, href: "/bookings/" + b.id, email: true }); redirect("/partner/bookings?ok=Booking accepted.");
}
export async function declineBooking(fd: FormData) {
  const { p, sup } = await requireSupplier("/partner/bookings"), b = await ownBooking(sup.id, clean(fd.get("id"), 40)), reason = cleanLong(fd.get("reason"), 300);
  if (reason.length < 3) redirect("/partner/bookings?e=reason");
  const { data } = await db().rpc("booking_supplier_decide", { p_booking: b.id, p_actor: p.id, p_accept: false, p_reason: reason }); if (!data?.ok) redirect("/partner/bookings?e=state");
  await audit(p.id, "booking_declined", b.id, { reason }); await pendingRefund(b.id);
  await notify(b.user_id, { title: `Booking ${b.ref} was declined by the property`, body: "Your payment will be refunded in full.", href: "/bookings/" + b.id, email: true }); redirect("/partner/bookings?ok=Booking declined. The guest is being refunded.");
}
export async function hostCancel(fd: FormData) {
  const { p, sup } = await requireSupplier("/partner/bookings"), b = await ownBooking(sup.id, clean(fd.get("id"), 40)), reason = cleanLong(fd.get("reason"), 300);
  if (b.status !== "confirmed") redirect("/partner/bookings?e=state"); if (reason.length < 3) redirect("/partner/bookings?e=reason");
  if (!(await allow("hostcancel", 10, 3600, p.id))) redirect("/partner/bookings?e=rate");
  const { data } = await db().rpc("booking_cancel", { p_booking: b.id, p_actor: p.id, p_by: "supplier", p_reason: reason }); if (!data?.ok) redirect("/partner/bookings?e=state");
  await audit(p.id, "booking_cancelled_by_host", b.id, { reason, refund_minor: data.refund_minor }); if (data.refund_minor > 0) await pendingRefund(b.id);
  await notify(b.user_id, { title: `Booking ${b.ref} was cancelled by the property`, body: "Any refund due is being processed.", href: "/bookings/" + b.id, email: true }); redirect("/partner/bookings?ok=Booking cancelled.");
}
export async function replyReview(fd: FormData) {
  const { p, sup } = await requireSupplier("/partner/reviews"), rid = clean(fd.get("id"), 40), text = cleanLong(fd.get("reply"), 1000);
  if (!UUID.test(rid) || text.length < 2) redirect("/partner/reviews?e=reply");
  const { data: props } = await db().from("properties").select("id").eq("supplier_id", sup.id);
  const { data } = await db().from("reviews").update({ supplier_reply: text, reply_at: new Date().toISOString() }).eq("id", rid).in("property_id", (props || []).map((x: any) => x.id)).is("supplier_reply", null).select("id");
  if (!data?.length) redirect("/partner/reviews?e=reply"); await audit(p.id, "review_replied", rid); redirect("/partner/reviews?ok=Reply posted.");
}
