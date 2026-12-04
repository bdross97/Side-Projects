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

export interface CardioDay {
  date: IsoDate;
  completed: boolean;
  minutes: number | null;
}

/**
 * Meals and cardio together: (meal slots checked + cardio days done) over
 * (meal slots planned + cardio days planned). Holidays are left out.
 */
export function dayAdherence(
  dates: IsoDate[],
  logs: DayMeals[],
  slotsPerDay: string[],
  cardioPlanned: Set<IsoDate>,
  cardio: CardioDay[],
): number | null {
  const holiday = new Set(logs.filter((l) => l.dayType === "holiday").map((l) => l.date));
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const done = new Set(cardio.filter((c) => c.completed).map((c) => c.date));
  let planned = 0;
  let hit = 0;
  for (const d of dates) {
    if (holiday.has(d)) continue;
    planned += slotsPerDay.length;
    hit += byDate.get(d)?.doneSlots.filter((s) => slotsPerDay.includes(s)).length ?? 0;
    if (cardioPlanned.has(d)) {
      planned += 1;
      if (done.has(d)) hit += 1;
    }
  }
  return planned === 0 ? null : (hit / planned) * 100;
}

/** % of Stairmaster days where logged minutes reached what was prescribed. */
export function cardioMinutesPct(planned: { date: IsoDate; minutes: number }[], cardio: CardioDay[]): number | null {
  if (planned.length === 0) return null;
  const by = new Map(cardio.map((c) => [c.date, c]));
  const ok = planned.filter((p) => {
    const c = by.get(p.date);
    return c?.completed && (c.minutes ?? 0) >= p.minutes;
  }).length;
  return (ok / planned.length) * 100;
}
