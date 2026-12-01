import { BadRequest, body, route } from "@/server/api";
import { getSession, updateSession } from "@/server/store";

type Ctx = { params: Promise<{ id: string }> };

/** Finish a session: { status: "done" | "partial" }. */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || !(await getSession(id))) throw new BadRequest("No such session");
  const b = await body(req);
  if (b.status !== "done" && b.status !== "partial") throw new BadRequest("status must be done or partial");
  await updateSession(id, {
    status: b.status,
    endedAt: new Date(),
    notes: typeof b.notes === "string" ? b.notes.slice(0, 2000) : undefined,
  });
  return { ok: true };
});
