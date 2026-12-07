"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong } from "@/lib/format";

const UUID = /^[0-9a-f-]{36}$/i, CATS = ["booking", "payment", "refund", "cancellation", "safety", "account", "other"];
export const TICKET_CATS = CATS;
export async function createTicket(fd: FormData) {
  const p = await requireUser("/support/new"), subject = clean(fd.get("subject"), 140), body = cleanLong(fd.get("body"), 4000), category = clean(fd.get("category"), 20), bk = clean(fd.get("booking"), 40);
  const back = "/support/new" + (UUID.test(bk) ? `?booking=${bk}` : ""), err = (e: string): never => redirect(back + (back.includes("?") ? "&" : "?") + "e=" + e);
  if (subject.length < 4 || body.length < 10) err("short"); if (!CATS.includes(category)) err("category");
  if (!(await allow("ticket_new", 5, 3600, p.id))) err("rate");
  let bookingId: string | null = null, supplierId: string | null = null;
  if (UUID.test(bk)) { const { data: b } = await db().from("bookings").select("id,supplier_id").eq("id", bk).eq("user_id", p.id).maybeSingle(); if (!b) err("booking"); bookingId = b.id; supplierId = b.supplier_id; }
  const { data: t, error } = await db().from("support_tickets").insert({ user_id: p.id, booking_id: bookingId, supplier_id: supplierId, category, priority: "normal", subject }).select("id").single();
  if (error || !t) err("save");
  await db().from("support_messages").insert({ ticket_id: t.id, author_id: p.id, body });
  redirect(`/support/${t.id}?ok=1`);
}
export async function replyTicket(fd: FormData) {
  const id = clean(fd.get("id"), 40); if (!UUID.test(id)) redirect("/support");
  const back = `/support/${id}`, p = await requireUser(back), body = cleanLong(fd.get("body"), 4000);
  const { data: t } = await db().from("support_tickets").select("id,status").eq("id", id).eq("user_id", p.id).maybeSingle(); if (!t) redirect("/support");
  if (t.status === "closed") redirect(back + "?e=closed"); if (body.length < 2) redirect(back + "?e=short");
  if (!(await allow("ticket_reply", 10, 3600, p.id))) redirect(back + "?e=rate");
  await db().from("support_messages").insert({ ticket_id: id, author_id: p.id, body });
  await db().from("support_tickets").update({ status: "open", updated_at: new Date().toISOString() }).eq("id", id);
  redirect(back + "?ok=1");
}
