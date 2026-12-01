import { BadRequest, body, num, route, str } from "@/server/api";
import { deleteSet, getSession, upsertSet } from "@/server/store";

/** Log or re-log a set. clientId makes retries from the offline queue safe. */
export const POST = route(async (req) => {
  const b = await body(req);
  const sessionId = num(b.sessionId, "sessionId", 1, Number.MAX_SAFE_INTEGER);
  if (!(await getSession(sessionId))) throw new BadRequest("No such session");
  const rir = b.rir == null ? null : num(b.rir, "rir", 0, 3);
  await upsertSet({
    clientId: str(b.clientId, "clientId", 64),
    sessionId,
    exerciseKey: str(b.exerciseKey, "exerciseKey", 64),
    setIndex: num(b.setIndex, "setIndex", 0, 20),
    weightLb: num(b.weightLb, "weightLb", -300, 2000),
    reps: Math.round(num(b.reps, "reps", 0, 600)),
    rir,
    isMakeup: b.isMakeup === true,
  });
  return { ok: true };
});

export const DELETE = route(async (req) => {
  await deleteSet(str((await body(req)).clientId, "clientId", 64));
  return { ok: true };
});
