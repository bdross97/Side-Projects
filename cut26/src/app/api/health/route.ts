import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, hasDb } from "@/db";
import { requireAuth } from "@/lib/server-auth";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;

  if (!hasDb()) return NextResponse.json({ ok: true, db: "not configured" });
  try {
    await db().execute(sql`select 1`);
    return NextResponse.json({ ok: true, db: "ok" });
  } catch (err) {
    return NextResponse.json({ ok: false, db: String(err) }, { status: 500 });
  }
}
