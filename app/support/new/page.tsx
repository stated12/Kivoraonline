import { requireUser } from "@/lib/session";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import { createTicket } from "../actions";
export const metadata = { title: "New support ticket", robots: { index: false } };
const MSG: Record<string, string> = { short: "Add a subject (4+ characters) and describe the problem (10+ characters).", category: "Pick a topic.", rate: "Too many tickets. Please try again later.", booking: "That booking was not found on your account.", save: "Could not create the ticket. Please try again." };
const CATS: [string, string][] = [["booking", "Booking"], ["payment", "Payment"], ["refund", "Refund"], ["cancellation", "Cancellation"], ["safety", "Safety"], ["account", "Account"], ["other", "Other"]];
export default async function NewTicket({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, bk = /^[0-9a-f-]{36}$/i.test(sp.booking || "") ? sp.booking! : ""; await requireUser("/support/new" + (bk ? `?booking=${bk}` : ""));
  return (<div className="wrap max-w-xl py-8"><h1 className="text-3xl">Contact support</h1><div className="mt-3"><Flash err={sp.e ? MSG[sp.e] || "Error." : undefined} /></div>
    <form action={createTicket} className="card mt-3 space-y-3 p-4">{bk && <><input type="hidden" name="booking" value={bk} /><p className="text-sm text-muted">This ticket will be linked to your booking.</p></>}
      <div><label className="label" htmlFor="c">Topic</label><select id="c" name="category" className="input" defaultValue={bk ? "booking" : "other"}>{CATS.map((c) => <option key={c[0]} value={c[0]}>{c[1]}</option>)}</select></div>
      <div><label className="label" htmlFor="s">Subject</label><input id="s" name="subject" required minLength={4} maxLength={140} className="input" /></div>
      <div><label className="label" htmlFor="b">What happened?</label><textarea id="b" name="body" required minLength={10} maxLength={4000} className="input" /></div>
      <Submit pending="Sending...">Send</Submit></form></div>);
}
