import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.online").replace(/\/$/, "");
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = ["", "/stays", "/explore", "/destinations", "/shop", "/guides", "/partner", "/plan", "/support", "/policies/terms", "/policies/privacy", "/policies/cancellation", "/policies/cookies", "/policies/supplier-terms"].map((p) => ({ url: site + p }));
  try { const [{ data: s }, { data: a }] = await Promise.all([db().from("properties").select("slug,updated_at").eq("status", "published").limit(2000), db().from("articles").select("slug,updated_at").eq("status", "published").eq("noindex", false).limit(2000)]);
    const { DESTINATIONS } = await import("@/lib/destinations"); const dd = DESTINATIONS.map((d) => ({ url: `${site}/destinations/${d.slug}` }));
    return [...base, ...dd, ...(s || []).map((x: any) => ({ url: `${site}/stays/${x.slug}`, lastModified: x.updated_at })), ...(a || []).map((x: any) => ({ url: `${site}/guides/${x.slug}`, lastModified: x.updated_at }))]; } catch { return base; }
}
