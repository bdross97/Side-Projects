import { baseline } from "@/plan/baseline";
import { dailyTargets } from "@/plan/schedule";
import type { PortionLevel } from "@/plan/types";

/** Settings keys and their seed values. The DB row wins once it exists. */
export const settingDefaults = {
  start_date: baseline.startDate,
  sex: baseline.sex,
  age: baseline.age,
  height_in: baseline.heightIn,
  start_weight_lb: baseline.startWeightLb,
  start_waist_in: baseline.startWaistIn,
  target_loss_pct_per_week: baseline.targetLossPctPerWeek,
  weekday_gym_time: dailyTargets.weekdayGymTime,
  lights_out: dailyTargets.lightsOut,
  step_target: dailyTargets.steps,
  protein_target_g: 190,
  /** Fed weigh-ins are adjusted down by this much in the trend. */
  fed_offset_lb: 1.5,
  /** Protein pancake servings left from the weekly batch. */
  pancake_stock: 0,
  /** null = let the engine decide. */
  portion_level_override: null as PortionLevel | null,
};

export type Settings = typeof settingDefaults;
export type SettingKey = keyof Settings;

export function mergeSettings(rows: { key: string; value: unknown }[]): Settings {
  const out: Record<string, unknown> = { ...settingDefaults };
  for (const r of rows) if (r.key in settingDefaults) out[r.key] = r.value;
  return out as Settings;
}
