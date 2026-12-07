import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import AdminNav from "@/components/AdminNav";
import { staffReply, setTicket } from "../../ticket-actions";
export const metadata = { title: "Ticket", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function AdminTicket({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams, p = await requireStaff(`/admin/tickets/${id}`, "ops_admin", "support_agent"); if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: t } = await db().from("support_tickets").select("*").eq("id", id).maybeSingle(); if (!t) notFound();
  const [{ data: ms }, { data: u }] = await Promise.all([db().from("support_messages").select("id,author_id,internal,body,created_at").eq("ticket_id", id).order("created_at"), db().from("profiles").select("email,full_name").eq("id", t.user_id).maybeSingle()]);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-2xl py-6"><p className="text-sm"><Link href="/admin/tickets" className="underline">Tickets</Link></p><h1 className="mt-1 text-2xl">{t.subject}</h1>
    <p className="mt-1 text-sm text-muted">{u?.full_name || "User"} · {u?.email} · {t.category}{t.booking_id && <> · <Link className="underline" href={`/admin/bookings/${t.booking_id}`}>booking</Link></>}</p>
    <div className="mt-3"><Flash err={sp.e ? "Check your input (reply text, rate limit or bad value)." : undefined} ok={sp.ok} /></div>
    <form action={setTicket} className="card mt-3 flex flex-wrap items-end gap-2 p-4"><input type="hidden" name="id" value={id} />
      <div><label className="label">Status</label><select name="status" defaultValue={t.status} className="input">{["open", "waiting", "resolved", "closed"].map((s) => <option key={s}>{s}</option>)}</select></div>
      <div><label className="label">Priority</label><select name="priority" defaultValue={t.priority} className="input">{["low", "normal", "high", "urgent"].map((s) => <option key={s}>{s}</option>)}</select></div><Submit className="btn btn-dark btn-sm" pending="...">Update</Submit></form>
    <div className="mt-3 space-y-3">{(ms || []).map((m: any) => <div key={m.id} className={`card p-4 ${m.internal ? "border-dashed bg-soft" : ""}`}><p className="text-xs font-bold text-muted">{m.internal ? "INTERNAL NOTE (hidden from user)" : m.author_id === t.user_id ? "Customer" : "Staff"} · {dateFmt(m.created_at, "Asia/Kolkata")}</p><p className="mt-1 whitespace-pre-line text-sm">{m.body}</p></div>)}</div>
    <form action={staffReply} className="card mt-4 space-y-3 p-4"><input type="hidden" name="id" value={id} /><label className="label" htmlFor="r">Reply or note</label><textarea id="r" name="body" required maxLength={4000} className="input" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="internal" /> Internal note only (the user will not see it and is not notified)</label><Submit pending="Sending...">Send</Submit></form>
  </div></>);
}
