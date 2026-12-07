"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong, isPhone, normPhone } from "@/lib/format";
import { isDay } from "@/lib/travel";
export async function createBooking(fd: FormData) {
  const g = (k: string) => clean(fd.get(k), 80), uuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
  const room = g("room"), plan = g("plan"), ci = g("in"), co = g("out"), slug = g("slug");
  const adults = Math.min(Math.max(parseInt(g("adults")) || 1, 1), 12), rooms = Math.min(Math.max(parseInt(g("rooms")) || 1, 1), 5), children = Math.min(Math.max(parseInt(g("children")) || 0, 0), 8), expected = parseInt(g("expected"));
  const back = (e: string) => redirect(`/book?room=${room}&plan=${plan}&in=${ci}&out=${co}&adults=${adults}&children=${children}&rooms=${rooms}&e=${e}`);
  if (!uuid(room) || !uuid(plan) || !isDay(ci) || !isDay(co) || !Number.isFinite(expected) || g("idem").length < 8) redirect("/stays");
  const p = await requireUser("/stays/" + slug);
  if (!(await allow("book", 10, 3600, p.id))) back("rate");
  if (fd.get("agree") !== "on") back("agree");
  const name = clean(fd.get("name"), 80), email = clean(fd.get("email"), 120).toLowerCase(), phone = normPhone(clean(fd.get("phone"), 20));
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || (phone && !isPhone(phone))) back("guest_required");
  const { data, error } = await db().rpc("booking_create", { p_user: p.id, p_room: room, p_plan: plan, p_in: ci, p_out: co, p_rooms: rooms, p_adults: adults, p_children: children, p_name: name, p_email: email, p_phone: phone || null, p_req: cleanLong(fd.get("req"), 500) || null, p_expected: expected, p_idem: g("idem") });
  if (error) { console.error("[booking_create]", error.message); back("failed"); }
  if (!data?.ok) back(data?.error === "price_changed" ? "price_changed" : data?.error === "not_available" ? "not_available" : "failed");
  redirect(`/bookings/${data.booking_id}?pay=1`);
}
