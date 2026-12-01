// Day 1 onboarding: which date the baseline lands on, and input checks.

import { addDays, type IsoDate } from "@/lib/time";

/** After this local hour on Day 1, the weigh-in isn't a morning one. */
export const LATE_HOUR = 12;

export type BaselineChoice =
  | { key: "planned"; label: string; date: IsoDate; startDate: IsoDate }
  | { key: "today"; label: string; date: IsoDate; startDate: IsoDate }
  | { key: "tomorrow"; label: string; date: null; startDate: IsoDate };

export interface BaselinePlan {
  /** No prompt needed: save straight to this choice. */
  auto: BaselineChoice | null;
  question: string | null;
  choices: BaselineChoice[];
}

const short = (d: IsoDate) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * today = plan date (Denver, 4 a.m. rollover). hour = local hour now.
 * - Before the planned start: ask whether to start today or log it for the planned date.
 * - On the planned start, morning: no prompt.
 * - On the planned start, after noon: use it anyway, or weigh in tomorrow morning.
 * - After the planned start: use today as Day 1, or backdate to the planned date.
 */
export function planBaseline(today: IsoDate, hour: number, plannedStart: IsoDate): BaselinePlan {
  const planned: BaselineChoice = {
    key: "planned",
    label: `Backdate to ${short(plannedStart)}`,
    date: plannedStart,
    startDate: plannedStart,
  };
  const useToday: BaselineChoice = { key: "today", label: "Use today as Day 1", date: today, startDate: today };

  if (today === plannedStart) {
    if (hour < LATE_HOUR) return { auto: useToday, question: null, choices: [useToday] };
    const tomorrow: BaselineChoice = {
      key: "tomorrow",
      label: "Weigh in tomorrow morning",
      date: null,
      startDate: addDays(today, 1),
    };
    return {
      auto: null,
      question: "Not a morning weigh-in. Use it as Day 1, or start tomorrow?",
      choices: [useToday, tomorrow],
    };
  }
  if (today > plannedStart) {
    return {
      auto: null,
      question: `Use today as Day 1, or backdate to ${short(plannedStart)}?`,
      choices: [useToday, planned],
    };
  }
  return {
    auto: null,
    question: `Plan starts ${short(plannedStart)}. Start today instead, or log this for ${short(plannedStart)}?`,
    choices: [useToday, { ...planned, label: `Log for ${short(plannedStart)}` }],
  };
}

export interface BaselineCheck {
  errors: string[];
  /** Plausible but odd. Ask to confirm. */
  warnings: string[];
}

export const WEIGHT_RANGE: [number, number] = [150, 300];
export const WAIST_RANGE: [number, number] = [25, 60];

export function checkBaseline(
  weightLb: number | null,
  waistIn: number | null,
  expectedWeight: [number, number] = [221, 222],
): BaselineCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (weightLb == null || !Number.isFinite(weightLb)) errors.push("Enter your weight.");
  else if (weightLb < WEIGHT_RANGE[0] || weightLb > WEIGHT_RANGE[1])
    errors.push(`Weight must be ${WEIGHT_RANGE[0]} to ${WEIGHT_RANGE[1]} lb.`);
  else if (weightLb < expectedWeight[0] - 10 || weightLb > expectedWeight[1] + 10)
    warnings.push(`${weightLb} lb is way off the ${expectedWeight[0]} to ${expectedWeight[1]} expected.`);

  if (waistIn == null || !Number.isFinite(waistIn)) errors.push("Enter your waist.");
  else if (waistIn < WAIST_RANGE[0] || waistIn > WAIST_RANGE[1])
    errors.push(`Waist must be ${WAIST_RANGE[0]} to ${WAIST_RANGE[1]} in.`);
  else if (waistIn < 32 || waistIn > 48) warnings.push(`Double-check ${waistIn} in. Tape at the belly button, relaxed.`);

  return { errors, warnings };
}

/** Round to one decimal (weight) or the nearest quarter inch (waist). */
export const roundWeight = (n: number) => Math.round(n * 10) / 10;
export const roundWaist = (n: number) => Math.round(n * 4) / 4;
