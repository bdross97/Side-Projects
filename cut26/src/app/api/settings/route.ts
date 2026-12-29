import { roundWaist, roundWeight } from "@/engine/baseline";
import type { Settings } from "@/lib/settings";
import { BadRequest, body, date, num, route } from "@/server/api";
import { setSettings } from "@/server/store";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Partial update. null clears a value back to the plan default. */
export const PATCH = route(async (req) => {
  const b = await body(req);
  const patch: Partial<Settings> = {};
  if ("start_date" in b) patch.start_date = date(b.start_date, "start_date");
  if ("start_weight_lb" in b) patch.start_weight_lb = b.start_weight_lb == null ? null : roundWeight(num(b.start_weight_lb, "Start weight", 150, 300));
  if ("start_waist_in" in b) patch.start_waist_in = b.start_waist_in == null ? null : roundWaist(num(b.start_waist_in, "Start waist", 25, 60));
  if ("portion_level_override" in b) {
    patch.portion_level_override =
      b.portion_level_override == null ? null : (num(b.portion_level_override, "Portion level", -3, 1) as Settings["portion_level_override"]);
  }
  for (const k of ["weekday_gym_time", "lights_out"] as const) {
    if (k in b) {
      if (typeof b[k] !== "string" || !TIME.test(b[k] as string)) throw new BadRequest(`${k} must be HH:MM`);
      patch[k] = b[k] as string;
    }
  }
  if ("protein_target_g" in b) patch.protein_target_g = Math.round(num(b.protein_target_g, "Protein target", 80, 350));
  if ("fed_offset_lb" in b) patch.fed_offset_lb = Math.round(num(b.fed_offset_lb, "Fed offset", 0, 5) * 10) / 10;
  if ("pancake_stock" in b) patch.pancake_stock = Math.round(num(b.pancake_stock, "Pancake stock", 0, 50) * 2) / 2;
  if ("step_target" in b) patch.step_target = Math.round(num(b.step_target, "Step target", 0, 50000));
  if (Object.keys(patch).length === 0) throw new BadRequest("Nothing to save");
  await setSettings(patch);
  return { ok: true };
});
