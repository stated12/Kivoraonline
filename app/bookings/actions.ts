"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, audit } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong } from "@/lib/format";
import { processRefund } from "@/lib/refunds";
import { notifySupplier } from "@/lib/notify";
async function own(id: string, uid: string) { if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/bookings"); const { data } = await db().from("bookings").select("*").eq("id", id).eq("user_id", uid).maybeSingle(); if (!data) redirect("/bookings"); return data; }
export async function cancelBooking(fd: FormData) {
  const id = clean(fd.get("id"), 40), p = await requireUser("/bookings/" + id), b = await own(id, p.id);
  if (!(await allow("cancel", 10, 3600, p.id))) redirect(`/bookings/${id}?e=rate`);
  const { data, error } = await db().rpc("booking_cancel", { p_booking: id, p_actor: p.id, p_by: "user", p_reason: cleanLong(fd.get("reason"), 300) || "Cancelled by guest" });
  if (error || !data?.ok) redirect(`/bookings/${id}?e=${data?.error === "not_cancellable" ? "no_cancel" : "failed"}`);
  await audit(p.id, "booking_cancelled_by_guest", id, { refund_minor: data.refund_minor });
  if (data.refund_minor > 0) { const { data: r } = await db().from("refunds").select("id").eq("booking_id", id).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle(); if (r) await processRefund(r.id); }
  await notifySupplier(b.supplier_id, { title: `Booking ${b.ref} was cancelled by the guest`, href: "/partner/bookings" });
  redirect(`/bookings/${id}?ok=cancelled`);
}
export async function submitReview(fd: FormData) {
  const id = clean(fd.get("id"), 40), p = await requireUser("/bookings/" + id); await own(id, p.id);
  const { data } = await db().rpc("review_create", { p_user: p.id, p_booking: id, p_rating: parseInt(clean(fd.get("rating"), 2)) || 0, p_title: clean(fd.get("title"), 100) || null, p_body: cleanLong(fd.get("body"), 1500) || null });
  redirect(`/bookings/${id}?${data?.ok ? "ok=reviewed" : "e=" + (data?.error === "already" ? "reviewed" : "review")}`);
}
