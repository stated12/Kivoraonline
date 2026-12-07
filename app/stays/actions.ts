"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { clean } from "@/lib/format";
export async function toggleSave(fd: FormData) {
  const id = clean(fd.get("property"), 40), slug = clean(fd.get("slug"), 80);
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/stays");
  const p = await requireUser(`/stays/${slug}`);
  const { data } = await db().from("saved_items").select("property_id").eq("user_id", p.id).eq("property_id", id).maybeSingle();
  if (data) await db().from("saved_items").delete().eq("user_id", p.id).eq("property_id", id);
  else await db().from("saved_items").insert({ user_id: p.id, property_id: id });
  redirect(`/stays/${slug}`);
}
