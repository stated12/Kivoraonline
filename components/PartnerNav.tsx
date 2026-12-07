import Link from "next/link";
const LINKS: [string, string][] = [["/partner/portal", "Home"], ["/partner/properties", "Properties"], ["/partner/bookings", "Bookings"], ["/partner/reviews", "Reviews"], ["/partner/payouts", "Payouts"], ["/partner/documents", "Documents"]];
/** Host portal navigation. A horizontal scroll strip, so it fits a phone. Pages still check access themselves. */
export default function PartnerNav({ active }: { active?: string }) {
  return (<nav aria-label="Host portal" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">{LINKS.map(([h, l]) => <Link key={h} href={h} className={`btn btn-sm whitespace-nowrap ${active === l ? "btn-dark" : "btn-line"}`}>{l}</Link>)}</nav>);
}
