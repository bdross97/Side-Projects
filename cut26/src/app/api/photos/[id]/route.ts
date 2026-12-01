import { get } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { route } from "@/server/api";

type Ctx = { params: Promise<{ id: string }> };
const access = (process.env.BLOB_ACCESS === "public" ? "public" : "private") as "public" | "private";

/** Streams a progress photo through the app, so the blob URL never reaches the browser. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const id = Number((await params).id);
  const [row] = Number.isInteger(id)
    ? await db().select().from(schema.photos).where(eq(schema.photos.id, id))
    : [];
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const res = await get(row.blobUrl, { access });
  if (!res?.stream) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new Response(res.stream, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
});
