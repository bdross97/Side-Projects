import { roundWaist } from "@/engine/baseline";
import { BadRequest, body, date, optNum, route } from "@/server/api";
import { upsertMeasurement } from "@/server/store";

/** Tape on any day. Saves only, never runs the weekly portion decision. */
export const POST = route(async (req) => {
  const b = await body(req);
  const d = date(b.date);
  const q = (v: number | null | undefined) => (v == null ? v : roundWaist(v));
  const m = {
    waistIn: q(optNum(b.waistIn, "Waist", 25, 60)),
    chestIn: q(optNum(b.chestIn, "Chest", 25, 70)),
    armIn: q(optNum(b.armIn, "Arm", 8, 30)),
    thighIn: q(optNum(b.thighIn, "Thigh", 12, 40)),
  };
  if (Object.values(m).every((v) => v == null)) throw new BadRequest("Enter at least one measurement");
  await upsertMeasurement(d, {
    ...m,
    fasted: b.fasted !== false,
    measuredAt: b.measuredAt == null ? new Date() : new Date(Number(b.measuredAt)),
  });
  return { ok: true };
});
