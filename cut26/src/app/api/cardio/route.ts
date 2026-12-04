import { BadRequest, body, date, optNum, route } from "@/server/api";
import { upsertCardio, type CardioRow } from "@/server/store";

const TYPES = ["stairmaster", "incline_walk", "outdoor_walk", "other"] as const;

/** { date, type, minutes, completed } */
export const PUT = route(async (req) => {
  const b = await body(req);
  if (!TYPES.includes(b.type as (typeof TYPES)[number])) throw new BadRequest("Bad cardio type");
  if (typeof b.completed !== "boolean") throw new BadRequest("completed must be true or false");
  const minutes = optNum(b.minutes, "Minutes", 0, 300);
  await upsertCardio(date(b.date), {
    type: b.type as CardioRow["type"],
    minutes: minutes == null ? null : Math.round(minutes),
    completed: b.completed,
  });
  return { ok: true };
});
