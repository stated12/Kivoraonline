import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dayFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import Flash from "@/components/Flash";
import AdminNav from "@/components/AdminNav";
import { createArticle } from "../article-actions";
export const metadata = { title: "Articles", robots: { index: false } };
export const dynamic = "force-dynamic";
const ST = ["draft", "review", "scheduled", "published", "archived"];
export default async function Articles({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await requireStaff("/admin/articles", "ops_admin", "content_editor"), sp = await searchParams, st = ST.includes(sp.status || "") ? sp.status! : "draft";
  const { data } = await db().from("articles").select("id,title,slug,category,status,updated_at,author_name").eq("status", st).order("updated_at", { ascending: false }).limit(100);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Articles</h1>
    <div className="mt-3"><Flash err={sp.e ? "Could not create. Title needs 3+ characters." : undefined} /></div>
    <form action={createArticle} className="card mt-3 flex flex-wrap items-end gap-2 p-4"><div className="min-w-0 flex-1"><label className="label" htmlFor="t">New article title</label><input id="t" name="title" required minLength={3} maxLength={140} className="input" /></div><Submit pending="Creating...">Create draft</Submit></form>
    <div className="mt-3 flex flex-wrap gap-2">{ST.map((s) => <Link key={s} href={`/admin/articles?status=${s}`} className={`chip ${s === st ? "chip-ok" : ""}`}>{s}</Link>)}</div>
    <div className="mt-4 space-y-3">{(data || []).map((a: any) => <Link key={a.id} href={`/admin/articles/${a.id}`} className="card block p-4"><p className="font-bold">{a.title}</p><p className="text-sm text-muted">{a.category} · {a.author_name || "no author"} · edited {dayFmt(a.updated_at)}</p></Link>)}
      {!data?.length && <p className="card p-4 text-sm text-muted">No {st} articles.</p>}</div></div></>);
}
