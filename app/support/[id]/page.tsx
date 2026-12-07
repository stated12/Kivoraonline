import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import { replyTicket } from "../actions";
export const metadata = { title: "Support ticket", robots: { index: false } };
export const dynamic = "force-dynamic";
const MSG: Record<string, string> = { closed: "This ticket is closed. Please open a new one.", short: "Write a reply first.", rate: "Too many replies. Please try again later." };
export default async function Ticket({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams, p = await requireUser(`/support/${id}`); if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: t } = await db().from("support_tickets").select("*").eq("id", id).eq("user_id", p.id).maybeSingle(); if (!t) notFound();
  const { data: ms } = await db().from("support_messages").select("id,author_id,body,created_at").eq("ticket_id", id).eq("internal", false).order("created_at");
  return (<div className="wrap max-w-2xl py-8"><p className="text-sm"><Link href="/support" className="underline">Support</Link></p><h1 className="mt-1 text-2xl">{t.subject}</h1>
    <p className="mt-1 text-sm text-muted"><span className="chip mr-2">{t.status}</span>{t.booking_id && <Link href={`/bookings/${t.booking_id}`} className="underline">View booking</Link>}</p>
    <div className="mt-3"><Flash err={sp.e ? MSG[sp.e] : undefined} ok={sp.ok} /></div>
    <div className="mt-3 space-y-3">{(ms || []).map((m: any) => <div key={m.id} className={`card p-4 ${m.author_id === p.id ? "" : "bg-soft"}`}><p className="text-xs font-bold text-muted">{m.author_id === p.id ? "You" : "Kivora support"} · {dateFmt(m.created_at, "Asia/Kolkata")}</p><p className="mt-1 whitespace-pre-line text-sm">{m.body}</p></div>)}</div>
    {t.status !== "closed" && <form action={replyTicket} className="card mt-4 space-y-3 p-4"><input type="hidden" name="id" value={id} /><label className="label" htmlFor="r">Reply</label><textarea id="r" name="body" required maxLength={4000} className="input" /><Submit pending="Sending...">Send reply</Submit></form>}
  </div>);
}
