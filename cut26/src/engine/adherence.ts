// Meal adherence for the adherence gate (6a) and the heatmap.

import type { IsoDate } from "@/lib/time";

export interface DayMeals {
  date: IsoDate;
  dayType: string;
  /** Meal slot keys checked off that day. */
  doneSlots: string[];
}

/**
 * % of planned meal slots checked off across the given days. Days with no log
 * count as zero. Holidays are left out. Returns null if no days qualify.
 */
export function mealAdherence(dates: IsoDate[], logs: DayMeals[], slotsPerDay: string[]): number | null {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  let planned = 0;
  let done = 0;
  for (const d of dates) {
    const log = byDate.get(d);
    if (log?.dayType === "holiday") continue;
    planned += slotsPerDay.length;
    if (log) done += log.doneSlots.filter((s) => slotsPerDay.includes(s)).length;
  }
  return planned === 0 ? null : (done / planned) * 100;
}

/** Slot keys that count toward adherence, from a meals JSON blob. */
export function doneSlotsFrom(mealsJson: unknown): string[] {
  if (!mealsJson || typeof mealsJson !== "object") return [];
  return Object.entries(mealsJson as Record<string, unknown>)
    .filter(([, v]) => Boolean(v && typeof v === "object" && (v as { done?: boolean }).done))
    .map(([k]) => k);
}
