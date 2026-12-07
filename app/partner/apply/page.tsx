import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser, mySuppliers } from "@/lib/session";
import { SUPPLIER_KINDS, AGREEMENT_VERSION } from "@/lib/travel";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import { applySupplier } from "../actions";
export const metadata = { title: "Become a host", robots: { index: false } };
const ERR: Record<string, string> = { rate: "Too many attempts. Please wait a while.", verify: "Please verify your email address first, then apply.", missing: "Please fill in all required fields.", phone: "Enter a valid phone number with country code.", email: "Enter a valid contact email.", agree: "You must accept the host agreement.", failed: "Could not save your application. Please try again." };
export default async function Apply({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const sp = await searchParams, p = await requireUser("/partner/apply"); if ((await mySuppliers(p.id)).length) redirect("/partner/portal");
  const F = (label: string, name: string, extra: any = {}) => <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} className="input" {...extra} /></div>;
  return (<div className="wrap max-w-2xl py-8"><p className="kicker">Host application</p><h1 className="text-3xl">List your property</h1>
    <p className="mt-2 text-sm text-muted">Free to apply. We review every application and ask for documents before anything goes live.</p>
    <div className="mt-4"><Flash err={sp.e ? ERR[sp.e] || "Something went wrong." : undefined} /></div>
    <form action={applySupplier} className="card mt-4 space-y-3 p-4">
      <div><label className="label" htmlFor="kind">Type of business</label><select id="kind" name="kind" className="input" required>{SUPPLIER_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      {F("Business or property name", "name", { required: true, maxLength: 120 })}{F("Legal name (as on your registration or PAN)", "legal_name", { required: true, maxLength: 160 })}
      {F("Address", "address", { required: true, maxLength: 240 })}
      <div className="grid grid-cols-2 gap-3">{F("City", "city", { required: true, maxLength: 80 })}{F("State", "state", { maxLength: 80 })}</div>
      {F("Country", "country", { value: "India (IN)", disabled: true })}{F("Tax ID (GST or PAN), if you have one", "tax_id", { maxLength: 40 })}
      {F("Contact person", "contact_name", { required: true, maxLength: 100 })}{F("Contact phone (with country code)", "contact_phone", { required: true, type: "tel", placeholder: "+91..." })}
      {F("Contact email", "contact_email", { required: true, type: "email", defaultValue: p.email })}{F("Website or listing link (optional)", "website", { maxLength: 200 })}
      <div><label className="label" htmlFor="licence_note">Licences or permits you hold (optional)</label><textarea id="licence_note" name="licence_note" rows={2} maxLength={500} className="input" /></div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="agree" className="mt-1" required /><span>I accept the host agreement ({AGREEMENT_VERSION}, draft pending legal review) and confirm the details above are correct and I am authorised to list this property. See <Link href="/terms" className="underline">terms</Link>.</span></label>
      <Submit pending="Submitting...">Submit application</Submit></form></div>);
}
