import { emailUser } from "./email";
import { db } from "./db";
/** In-app notification for one user, optionally also emailed. Never throws. */
export async function notify(userId: string | null | undefined, n: { title: string; body?: string; href?: string; email?: boolean }) {
  if (!userId) return;
  try { await db().from("notifications").insert({ user_id: userId, title: n.title.slice(0, 140), body: n.body?.slice(0, 300) || null, href: n.href || null }); } catch (e: any) { console.error("[notify]", e?.message || e); }
  if (n.email) await emailUser(userId, { subject: n.title, body: n.body, href: n.href, kind: "notification" });
}
export async function notifySupplier(supplierId: string, n: { title: string; body?: string; href?: string; email?: boolean }) {
  try { const { data } = await db().from("supplier_members").select("user_id").eq("supplier_id", supplierId); await Promise.all((data || []).map((m: any) => notify(m.user_id, n))); } catch { /* best effort */ }
}
