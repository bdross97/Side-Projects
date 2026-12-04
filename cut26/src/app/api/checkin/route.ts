import { roundWaist } from "@/engine/baseline";
import { body, date, optNum, route } from "@/server/api";
import { runCheckin } from "@/server/engine";
import { upsertMeasurement } from "@/server/store";

/** Weekly check-in: save measurements, and on Sunday run the portion engine. */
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
  const meta = {
    fasted: b.fasted !== false,
    measuredAt: b.measuredAt == null ? new Date() : new Date(Number(b.measuredAt)),
  };
  if (Object.values(m).some((v) => v !== undefined)) await upsertMeasurement(d, { ...m, ...meta });
  const decision = await runCheckin(d);
  return { ok: true, decision };
});
