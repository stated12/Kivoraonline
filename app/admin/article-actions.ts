"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, audit } from "@/lib/session";
import { clean, cleanLong, list, slugify, randomSuffix } from "@/lib/format";
import { uploadImage } from "@/lib/media";
import { ARTICLE_CATEGORIES, isDay, todayIST } from "@/lib/travel";

const ROLES = ["ops_admin", "content_editor"], UUID = /^[0-9a-f-]{36}$/i, STATUSES = ["draft", "review", "scheduled", "published", "archived"];
function go(path: string, k: string, v: string): never { redirect(`${path}${path.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}`); }
const FIELDS = ["slug", "title", "excerpt", "body", "category", "tags", "author_name", "hero_path", "hero_alt", "hero_credit", "image_rights", "seo_title", "seo_desc", "canonical", "noindex", "sources", "last_verified", "status", "publish_at"];

async function snapshot(articleId: string, actor: string) {
  const { data: a } = await db().from("articles").select("*").eq("id", articleId).maybeSingle(); if (!a) return;
  const { data: last } = await db().from("article_versions").select("version").eq("article_id", articleId).order("version", { ascending: false }).limit(1);
  await db().from("article_versions").insert({ article_id: articleId, version: (last?.[0]?.version || 0) + 1, snapshot: a, edited_by: actor });
}

export async function createArticle(fd: FormData) {
  const p = await requireStaff("/admin/articles", ...ROLES), title = clean(fd.get("title"), 140);
  if (title.length < 3) go("/admin/articles", "e", "title");
  const { data, error } = await db().from("articles").insert({ title, slug: slugify(title) + "-" + randomSuffix(), author_id: p.id, author_name: p.full_name || null }).select("id").single();
  if (error || !data) go("/admin/articles", "e", "save");
  await snapshot(data.id, p.id); await audit(p.id, "article_created", data.id);
  redirect(`/admin/articles/${data.id}?ok=1`);
}

export async function saveArticle(fd: FormData) {
  const id = clean(fd.get("id"), 40); if (!UUID.test(id)) go("/admin/articles", "e", "bad_id");
  const back = `/admin/articles/${id}`, p = await requireStaff(back, ...ROLES);
  const { data: cur } = await db().from("articles").select("*").eq("id", id).maybeSingle(); if (!cur) go("/admin/articles", "e", "bad_id");
  const title = clean(fd.get("title"), 140), slug = slugify(clean(fd.get("slug"), 80)), category = clean(fd.get("category"), 40), status = clean(fd.get("status"), 12);
  const body = cleanLong(fd.get("body"), 40000), sources = cleanLong(fd.get("sources"), 4000), lv = clean(fd.get("last_verified"), 10), pa = clean(fd.get("publish_at"), 25);
  if (title.length < 3) go(back, "e", "title"); if (slug.length < 3) go(back, "e", "slug");
  if (!ARTICLE_CATEGORIES.some((c) => c[0] === category)) go(back, "e", "category"); if (!STATUSES.includes(status)) go(back, "e", "status");
  if (lv && (!isDay(lv) || lv > todayIST())) go(back, "e", "verified");
  const publishAt = pa && !isNaN(Date.parse(pa)) ? new Date(pa).toISOString() : null;
  let hero = cur.hero_path as string | null; const up = await uploadImage(fd.get("hero"), "articles"); if (up.error) go(back, "e", "image"); if (up.path) hero = up.path;
  const rights = cleanLong(fd.get("image_rights"), 300);
  if (status === "published" || status === "scheduled") {
    // Editorial honesty rule: nothing goes live without named sources and a verification date.
    if (sources.length < 10) go(back, "e", "sources"); if (!lv) go(back, "e", "verified"); if (body.length < 200) go(back, "e", "short");
    if (hero && !rights) go(back, "e", "rights"); if (status === "scheduled" && (!publishAt || Date.parse(publishAt) <= Date.now())) go(back, "e", "schedule");
  }
  const row: Record<string, any> = { slug, title, excerpt: cleanLong(fd.get("excerpt"), 300) || null, body, category, tags: list(fd.get("tags"), 10), author_name: clean(fd.get("author_name"), 80) || null, hero_path: hero, hero_alt: clean(fd.get("hero_alt"), 160) || null, hero_credit: clean(fd.get("hero_credit"), 160) || null, image_rights: rights || null, seo_title: clean(fd.get("seo_title"), 70) || null, seo_desc: clean(fd.get("seo_desc"), 170) || null, canonical: clean(fd.get("canonical"), 300) || null, noindex: fd.get("noindex") === "on", sources: sources || null, last_verified: lv || null, status, publish_at: status === "scheduled" ? publishAt : null, updated_at: new Date().toISOString() };
  if (row.canonical && !/^https:\/\//.test(row.canonical)) go(back, "e", "canonical");
  if (status === "published" && !cur.published_at) row.published_at = new Date().toISOString();
  if (status === "scheduled") row.published_at = publishAt;
  if (cur.status === "published" && status !== "published" && status !== "scheduled") row.published_at = cur.published_at;
  const { error } = await db().from("articles").update(row).eq("id", id); if (error) go(back, "e", error.code === "23505" ? "slug_taken" : "save");
  await snapshot(id, p.id); await audit(p.id, "article_saved", id, { status, from: cur.status });
  go(back, "ok", "1");
}

export async function restoreArticle(fd: FormData) {
  const id = clean(fd.get("id"), 40), vid = clean(fd.get("version"), 12); if (!UUID.test(id) || !/^\d+$/.test(vid)) go("/admin/articles", "e", "bad_id");
  const back = `/admin/articles/${id}`, p = await requireStaff(back, ...ROLES);
  const { data: v } = await db().from("article_versions").select("snapshot").eq("id", Number(vid)).eq("article_id", id).maybeSingle(); if (!v) go(back, "e", "bad_id");
  const row: Record<string, any> = {}; for (const k of FIELDS) if (k in v.snapshot) row[k] = v.snapshot[k];
  row.status = "draft"; row.published_at = null; row.publish_at = null; row.updated_at = new Date().toISOString(); // a restored version always returns to draft and must be re-published deliberately
  const { error } = await db().from("articles").update(row).eq("id", id); if (error) go(back, "e", "save");
  await snapshot(id, p.id); await audit(p.id, "article_restored", id, { version: vid });
  go(back, "ok", "Version restored as a draft.");
}
