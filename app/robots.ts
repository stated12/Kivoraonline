import type { MetadataRoute } from "next";
const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.online").replace(/\/$/, "");
export default function robots(): MetadataRoute.Robots { return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/book", "/bookings", "/account", "/partner/portal", "/go/"] }], sitemap: `${site}/sitemap.xml` }; }
