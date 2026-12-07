import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { getProfile } from "@/lib/session";
/** Logs an outbound partner click, then redirects to the admin-configured https template. Only {q} {in} {out} {adults} {children} are substituted, URL-encoded or validated. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params; const u = new URL(req.url);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(new URL("/", req.url));
  if (!(await allow("go", 60, 600))) return NextResponse.redirect(new URL("/", req.url));
  const { data: l } = await db().from("partner_links").select("id,url_template").eq("id", id).eq("active", true).maybeSingle();
  if (!l) return NextResponse.redirect(new URL("/", req.url));
  const g = (k: string) => u.searchParams.get(k) || "", day = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(g(k)) ? g(k) : "");
  const n = (k: string, d: number, max: number) => String(Math.min(Math.max(parseInt(g(k)) || d, 0), max));
  const dest = String(l.url_template).replace(/\{q\}/g, encodeURIComponent(g("q").slice(0, 80))).replace(/\{in\}/g, day("in")).replace(/\{out\}/g, day("out")).replace(/\{adults\}/g, String(Math.max(parseInt(n("adults", 2, 12)), 1))).replace(/\{children\}/g, n("children", 0, 8));
  if (!/^https:\/\//i.test(dest)) return NextResponse.redirect(new URL("/", req.url));
  let uid: string | null = null; try { uid = (await getProfile())?.id || null; } catch {}
  await db().from("partner_clicks").insert({ link_id: l.id, user_id: uid, query: g("q").slice(0, 80) || null });
  return NextResponse.redirect(dest, 302);
}
