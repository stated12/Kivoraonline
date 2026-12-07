import { db } from "./db";
import { GUIDES } from "./guides-seed";
import { todayIST } from "./travel";
const FLAG = "guides_seed_v1";
/** Inserts the starter guides once (skips slugs that exist). Safe to call on every visit: a settings flag makes it a single cheap read afterwards. */
export async function ensureStarterGuides(): Promise<number> {
  try {
    const { data: f } = await db().from("settings").select("key").eq("key", FLAG).maybeSingle(); if (f) return 0;
    const { data: ex } = await db().from("articles").select("slug").in("slug", GUIDES.map((g) => g.slug)); const have = new Set((ex || []).map((x: any) => x.slug));
    const now = new Date().toISOString(), day = todayIST();
    const rows = GUIDES.filter((g) => !have.has(g.slug)).map((g) => ({ slug: g.slug, title: g.title, excerpt: g.excerpt, body: g.body, category: g.category, tags: g.tags, author_name: "Kivora editorial", seo_title: g.seo_title, seo_desc: g.seo_desc, sources: "Compiled by Kivora editorial from general, well-established travel knowledge. Confirm entry rules, opening times, prices and conditions with official tourism boards before you travel.", last_verified: day, status: "published", published_at: now }));
    for (let i = 0; i < rows.length; i += 25) { const { error } = await db().from("articles").insert(rows.slice(i, i + 25)); if (error) { console.error("[guides seed]", error.message); return 0; } }
    await db().from("settings").upsert({ key: FLAG, value: { at: now, n: rows.length } }); return rows.length;
  } catch (e: any) { console.error("[guides seed]", e?.message); return 0; }
}
