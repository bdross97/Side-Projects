import { del, put } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { BadRequest, date, route } from "@/server/api";

const ANGLES = ["front", "side", "back"] as const;
const MAX_BYTES = 4 * 1024 * 1024;
/** Private keeps progress photos off the open internet. Set BLOB_ACCESS=public only if your store is public. */
const access = (process.env.BLOB_ACCESS === "public" ? "public" : "private") as "public" | "private";

/** multipart: date, angle, file (already resized client-side). Replaces that day's angle. */
export const POST = route(async (req) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Photo storage not set up. Connect a Blob store in Vercel." }, { status: 503 });
  }
  const form = await req.formData();
  const d = date(form.get("date"));
  const angle = form.get("angle");
  if (!ANGLES.includes(angle as (typeof ANGLES)[number])) throw new BadRequest("angle must be front, side, or back");
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) throw new BadRequest("No photo");
  if (file.size > MAX_BYTES) throw new BadRequest("Photo too big");

  const blob = await put(`progress/${d}-${angle}.jpg`, file, {
    access,
    addRandomSuffix: true,
    contentType: "image/jpeg",
  });

  const where = and(eq(schema.photos.date, d), eq(schema.photos.angle, angle as (typeof ANGLES)[number]));
  const old = await db().select().from(schema.photos).where(where);
  await db()
    .insert(schema.photos)
    .values({ date: d, angle: angle as (typeof ANGLES)[number], blobUrl: blob.url })
    .onConflictDoUpdate({ target: [schema.photos.date, schema.photos.angle], set: { blobUrl: blob.url, createdAt: new Date() } });
  for (const o of old) await del(o.blobUrl).catch(() => {});
  const [row] = await db().select().from(schema.photos).where(where);
  return { ok: true, id: row.id };
});
