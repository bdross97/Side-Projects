import { BadRequest, body, date, optNum, route } from "@/server/api";
import { batchStock } from "@/engine/pancakes";
import { getDayLogs, setSettings, upsertDay, type DayPatch } from "@/server/store";

const batchChecked = (meals: unknown) =>
  Boolean(((meals as Record<string, unknown> | null)?._prep as Record<string, boolean> | undefined)?.pancake_batch);

const DAY_TYPES = ["normal", "restaurant", "dj", "holiday"] as const;

export const PATCH = route(async (req) => {
  const b = await body(req);
  const d = date(b.date);
  const patch: DayPatch = {};

  if (b.dayType !== undefined) {
    if (!DAY_TYPES.includes(b.dayType as (typeof DAY_TYPES)[number])) throw new BadRequest("Bad day type");
    patch.dayType = b.dayType as DayPatch["dayType"];
  }
  if (b.mealsJson !== undefined) {
    if (!b.mealsJson || typeof b.mealsJson !== "object") throw new BadRequest("mealsJson must be an object");
    patch.mealsJson = b.mealsJson as Record<string, unknown>;
  }
  if (b.supplementsJson !== undefined) {
    if (!b.supplementsJson || typeof b.supplementsJson !== "object") throw new BadRequest("supplementsJson must be an object");
    patch.supplementsJson = b.supplementsJson as Record<string, boolean>;
  }
  for (const k of ["saunaDone", "plungeDone"] as const) {
    if (b[k] !== undefined) {
      if (typeof b[k] !== "boolean") throw new BadRequest(`${k} must be true or false`);
      patch[k] = b[k] as boolean;
    }
  }
  const nums: [keyof DayPatch, number, number][] = [
    ["waterStanleys", 0, 10],
    ["steps", 0, 100000],
    ["sleepHours", 0, 16],
    ["energy", 1, 5],
    ["soreness", 1, 5],
    ["saunaMin", 0, 300],
    ["plungeMin", 0, 60],
  ];
  for (const [k, min, max] of nums) {
    const v = optNum(b[k], k, min, max);
    if (v !== undefined) (patch as Record<string, unknown>)[k] = v === null ? null : k === "sleepHours" ? v : Math.round(v);
  }
  if (Object.keys(patch).length === 0) throw new BadRequest("Nothing to save");
  if (patch.waterStanleys === null) patch.waterStanleys = 0;
  // Checking the pancake batch off (not re-saving it) resets stock to a full batch.
  let pancakeStock: number | undefined;
  if (patch.mealsJson && batchChecked(patch.mealsJson)) {
    const [before] = await getDayLogs(d, d);
    if (!batchChecked(before?.mealsJson)) {
      pancakeStock = batchStock();
      await setSettings({ pancake_stock: pancakeStock });
    }
  }
  await upsertDay(d, patch);
  return { ok: true, pancakeStock };
});
