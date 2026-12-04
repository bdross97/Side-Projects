import { BadRequest, body, num, route, str } from "@/server/api";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { deleteSet, getSession, logEdit, upsertSet } from "@/server/store";

/** Log or re-log a set. clientId makes retries from the offline queue safe. */
export const POST = route(async (req) => {
  const b = await body(req);
  const sessionId = num(b.sessionId, "sessionId", 1, Number.MAX_SAFE_INTEGER);
  if (!(await getSession(sessionId))) throw new BadRequest("No such session");
  const rir = b.rir == null ? null : num(b.rir, "rir", 0, 3);
  const set = {
    clientId: str(b.clientId, "clientId", 64),
    sessionId,
    exerciseKey: str(b.exerciseKey, "exerciseKey", 64),
    setIndex: num(b.setIndex, "setIndex", 0, 20),
    weightLb: num(b.weightLb, "weightLb", -300, 2000),
    reps: Math.round(num(b.reps, "reps", 0, 600)),
    rir,
    isMakeup: b.isMakeup === true,
  };
  await upsertSet(set);
  await logEdit(sessionId, { action: "set", ...set });
  return { ok: true };
});

export const DELETE = route(async (req) => {
  const clientId = str((await body(req)).clientId, "clientId", 64);
  const [row] = await db().select().from(schema.setLogs).where(eq(schema.setLogs.clientId, clientId));
  await deleteSet(clientId);
  if (row) await logEdit(row.sessionId, { action: "delete_set", exerciseKey: row.exerciseKey, setIndex: row.setIndex, weightLb: row.weightLb, reps: row.reps });
  return { ok: true };
});
