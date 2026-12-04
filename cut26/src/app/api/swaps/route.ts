import { exercises } from "@/plan/workouts";
import { BadRequest, body, num, route, str } from "@/server/api";
import { getSession, logEdit, setSwap } from "@/server/store";

export const POST = route(async (req) => {
  const b = await body(req);
  const sessionId = num(b.sessionId, "sessionId", 1, Number.MAX_SAFE_INTEGER);
  if (!(await getSession(sessionId))) throw new BadRequest("No such session");
  const fromKey = str(b.fromKey, "fromKey", 64);
  const toKey = str(b.toKey, "toKey", 64);
  const allowed = fromKey === toKey || exercises[fromKey]?.swaps.some((s) => s.key === toKey);
  if (!allowed) throw new BadRequest("Not a swap option for that exercise");
  await setSwap(sessionId, fromKey, toKey, b.sameMovement === true);
  await logEdit(sessionId, { action: "swap", fromKey, toKey, sameMovement: b.sameMovement === true });
  return { ok: true };
});
