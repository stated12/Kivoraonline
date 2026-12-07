import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { processPendingRefunds } from "@/lib/refunds";
/** Called by Vercel Cron (see vercel.json) with Authorization: Bearer CRON_SECRET. Expires unpaid holds and unanswered requests, completes stays, retries refunds. */
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET; if (!s || req.headers.get("authorization") !== `Bearer ${s}`) return NextResponse.json({ ok: false }, { status: 401 });
  const { data, error } = await db().rpc("maintenance"); const r = await processPendingRefunds(20);
  return NextResponse.json({ ok: !error, maintenance: data, refunds: r });
}
