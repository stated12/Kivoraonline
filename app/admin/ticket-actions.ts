"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, audit } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong } from "@/lib/format";
import { notify } from "@/lib/notify";
const ROLES = ["ops_admin", "support_agent"], UUID = /^[0-9a-f-]{36}$/i;
export async function staffReply(fd: FormData) {
  const id = clean(fd.get("id"), 40); if (!UUID.test(id)) redirect("/admin/tickets");
  const back = `/admin/tickets/${id}`, p = await requireStaff(back, ...ROLES), body = cleanLong(fd.get("body"), 4000), internal = fd.get("internal") === "on";
  if (body.length < 2) redirect(back + "?e=short"); if (!(await allow("staff_reply", 60, 3600, p.id))) redirect(back + "?e=rate");
  const { data: t } = await db().from("support_tickets").select("id,user_id,subject").eq("id", id).maybeSingle(); if (!t) redirect("/admin/tickets");
  await db().from("support_messages").insert({ ticket_id: id, author_id: p.id, internal, body });
  const upd: Record<string, any> = { updated_at: new Date().toISOString() }; if (!internal) upd.status = "waiting"; upd.assigned_to = p.id;
  await db().from("support_tickets").update(upd).eq("id", id);
  if (!internal) await notify(t.user_id, { title: "Kivora support replied", body: `Re: ${t.subject}`.slice(0, 200), href: `/support/${id}`, email: true });
  await audit(p.id, internal ? "ticket_note" : "ticket_reply", id);
  redirect(back + "?ok=1");
}
export async function setTicket(fd: FormData) {
  const id = clean(fd.get("id"), 40); if (!UUID.test(id)) redirect("/admin/tickets");
  const back = `/admin/tickets/${id}`, p = await requireStaff(back, ...ROLES), st = clean(fd.get("status"), 12), pr = clean(fd.get("priority"), 10);
  if (!["open", "waiting", "resolved", "closed"].includes(st) || !["low", "normal", "high", "urgent"].includes(pr)) redirect(back + "?e=bad");
  const { data: t } = await db().from("support_tickets").select("user_id,subject,status").eq("id", id).maybeSingle(); if (!t) redirect("/admin/tickets");
  await db().from("support_tickets").update({ status: st, priority: pr, updated_at: new Date().toISOString() }).eq("id", id);
  if (st !== t.status && (st === "resolved" || st === "closed")) await notify(t.user_id, { title: `Your support ticket was marked ${st}`, body: t.subject, href: `/support/${id}`, email: true });
  await audit(p.id, "ticket_set", id, { status: st, priority: pr });
  redirect(back + "?ok=1");
}
