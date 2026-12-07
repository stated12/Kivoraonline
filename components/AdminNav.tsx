import Link from "next/link";
const LINKS: [string, string, string[]][] = [
  ["/admin", "Dashboard", []], ["/admin/suppliers", "Suppliers", ["ops_admin"]], ["/admin/properties", "Properties", ["ops_admin"]],
  ["/admin/bookings", "Bookings", ["ops_admin", "support_agent"]], ["/admin/refunds", "Refunds", ["ops_admin", "support_agent", "finance_admin"]],
  ["/admin/settlements", "Settlements", ["finance_admin"]], ["/admin/commission", "Commission", ["finance_admin"]],
  ["/admin/links", "Links and shop", ["ops_admin", "content_editor"]], ["/admin/providers", "Providers", ["ops_admin"]], ["/admin/reviews", "Reviews", ["ops_admin", "support_agent"]],
  ["/admin/tickets", "Tickets", ["ops_admin", "support_agent"]], ["/admin/articles", "Articles", ["ops_admin", "content_editor"]],
  ["/admin/users", "Users", ["super_admin"]], ["/admin/audit", "Audit", ["ops_admin"]]];
/** Links shown by role. Display only: every page and action re-checks the role on the server. */
export default function AdminNav({ roles }: { roles: string[] }) {
  const mfaOff = (process.env.ADMIN_MFA || "").trim().toLowerCase() === "off";
  const sa = roles.includes("super_admin");
  return (<nav aria-label="Admin" className="wrap pt-4">{mfaOff && <p className="notice notice-warn mb-2">Two-factor sign-in for admin is switched OFF (ADMIN_MFA=off). Remove that setting in Vercel before taking real payments.</p>}<div className="flex gap-2 overflow-x-auto pb-2">{LINKS.filter(([, , r]) => !r.length || sa || r.some((x) => roles.includes(x))).map(([h, t]) => <Link key={h} href={h} className="chip shrink-0 whitespace-nowrap">{t}</Link>)}</div></nav>);
}
