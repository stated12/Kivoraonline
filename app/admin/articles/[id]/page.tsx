import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { ARTICLE_CATEGORIES } from "@/lib/travel";
import { mediaUrl } from "@/lib/media";
import { dateFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import AdminNav from "@/components/AdminNav";
import { saveArticle, restoreArticle } from "../../article-actions";
export const metadata = { title: "Edit article", robots: { index: false } };
export const dynamic = "force-dynamic";
const MSG: Record<string, string> = { title: "Title needs 3+ characters.", slug: "Slug needs 3+ letters or numbers.", category: "Pick a category.", status: "Bad status.", verified: "Enter a last-verified date that is not in the future (required to publish).", sources: "List your sources (at least a few words) before publishing. We do not publish unsourced facts.", short: "The body is too short to publish.", rights: "State the image rights or credit before publishing with a hero image.", schedule: "Scheduling needs a future date and time.", canonical: "Canonical must be an https:// URL.", image: "Image upload failed (JPG, PNG or WebP, max 1.5 MB).", slug_taken: "That slug is already used.", save: "Could not save.", bad_id: "Not found." };
const F = ({ label, children }: { label: string; children: React.ReactNode }) => <div><label className="label">{label}</label>{children}</div>;
export default async function EditArticle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params, sp = await searchParams, p = await requireStaff(`/admin/articles/${id}`, "ops_admin", "content_editor");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: a } = await db().from("articles").select("*").eq("id", id).maybeSingle(); if (!a) notFound();
  const { data: vs } = await db().from("article_versions").select("id,version,created_at,snapshot").eq("article_id", id).order("version", { ascending: false }).limit(30);
  const pa = a.publish_at ? new Date(new Date(a.publish_at).getTime() + 5.5 * 3600e3).toISOString().slice(0, 16) : "";
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6">
    <p className="text-sm"><Link href="/admin/articles" className="underline">Articles</Link>{a.status === "published" && <> · <Link href={`/guides/${a.slug}`} className="underline">View live</Link></>}</p>
    <h1 className="mt-1 text-2xl">{a.title}</h1><span className="chip mt-1">{a.status}</span>
    <div className="mt-3"><Flash err={sp.e ? MSG[sp.e] || "Error." : undefined} ok={sp.ok} /></div>
    <form action={saveArticle} encType="multipart/form-data" className="card mt-3 space-y-3 p-4"><input type="hidden" name="id" value={a.id} />
      <F label="Title"><input name="title" required maxLength={140} defaultValue={a.title} className="input" /></F>
      <F label="Slug (URL)"><input name="slug" required maxLength={80} defaultValue={a.slug} className="input" /></F>
      <F label="Category"><select name="category" defaultValue={a.category} className="input">{ARTICLE_CATEGORIES.map((c) => <option key={c[0]} value={c[0]}>{c[1]}</option>)}</select></F>
      <F label="Short excerpt (max 300)"><textarea name="excerpt" maxLength={300} defaultValue={a.excerpt || ""} className="input" /></F>
      <F label="Body (blank line between paragraphs; start a line with ## for a heading)"><textarea name="body" rows={16} defaultValue={a.body} className="input" /></F>
      <F label="Tags (comma separated)"><input name="tags" defaultValue={(a.tags || []).join(", ")} className="input" /></F>
      <F label="Author name"><input name="author_name" maxLength={80} defaultValue={a.author_name || ""} className="input" /></F>
      <F label="Sources (required to publish: official sites, documents, visits. No invented facts)"><textarea name="sources" defaultValue={a.sources || ""} className="input" /></F>
      <F label="Last verified on (required to publish)"><input type="date" name="last_verified" defaultValue={a.last_verified || ""} className="input" /></F>
      <div className="rounded-xl bg-soft p-3"><p className="label">Hero image</p>{a.hero_path && /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaUrl(a.hero_path)} alt="" className="mb-2 h-32 rounded-lg object-cover" />}
        <input type="file" name="hero" accept="image/jpeg,image/png,image/webp" className="input" />
        <input name="hero_alt" placeholder="Alt text" maxLength={160} defaultValue={a.hero_alt || ""} className="input mt-2" /><input name="hero_credit" placeholder="Photo credit" maxLength={160} defaultValue={a.hero_credit || ""} className="input mt-2" /><input name="image_rights" placeholder="Rights: who owns it / licence" maxLength={300} defaultValue={a.image_rights || ""} className="input mt-2" /></div>
      <F label="SEO title (max 70)"><input name="seo_title" maxLength={70} defaultValue={a.seo_title || ""} className="input" /></F>
      <F label="SEO description (max 170)"><textarea name="seo_desc" maxLength={170} defaultValue={a.seo_desc || ""} className="input" style={{ minHeight: "4rem" }} /></F>
      <F label="Canonical URL (optional, https)"><input name="canonical" maxLength={300} defaultValue={a.canonical || ""} className="input" /></F>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="noindex" defaultChecked={a.noindex} /> Ask search engines not to index</label>
      <F label="Status"><select name="status" defaultValue={a.status} className="input">{["draft", "review", "scheduled", "published", "archived"].map((s) => <option key={s}>{s}</option>)}</select></F>
      <F label="Publish at (India time, for scheduled)"><input type="datetime-local" name="publish_at" defaultValue={pa} className="input" /></F>
      <Submit pending="Saving...">Save</Submit></form>
    <h2 className="mt-8 text-xl">Versions</h2>
    <div className="mt-2 space-y-2">{(vs || []).map((v: any) => <form key={v.id} action={restoreArticle} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="version" value={v.id} /><span>v{v.version} · {dateFmt(v.created_at, "Asia/Kolkata")} · {v.snapshot?.status}</span><Submit className="btn btn-line btn-sm" pending="...">Restore as draft</Submit></form>)}</div>
  </div></>);
}
