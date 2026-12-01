// Resolves what a given plan date looks like from the config alone. The queue
// logic for missed sessions (6b) replaces the weekday lookup in Phase 4.

import { baseline } from "@/plan/baseline";
import { dailyTargets, deloadRules, deloadWeeks, weeklySchedule } from "@/plan/schedule";
import { recoveryText } from "@/plan/recovery";
import { sessionTemplates } from "@/plan/workouts";
import type { PortionLevel, Prescription, ScheduleDay, SessionTemplate } from "@/plan/types";
import { daysBetween, phase1End as phase1EndFor, planWeek, weekdayOf, type IsoDate } from "@/lib/time";
import { cardioForLevel, mealsForLevel, type AdjustedSlot } from "./portions";

export type PlanStatus = "pre_start" | "phase1" | "phase2";

export interface PlanDay {
  date: IsoDate;
  phase1End: IsoDate;
  status: PlanStatus;
  week: number;
  totalWeeks: number;
  daysUntilStart: number;
  isDeload: boolean;
  schedule: ScheduleDay;
  session: SessionTemplate | null;
  meals: AdjustedSlot[];
  recovery: { title: string; steps: string[] };
  isSunday: boolean;
  isSaturday: boolean;
  isFriday: boolean;
  targets: typeof dailyTargets;
}

export function applyDeload(p: Prescription): Prescription {
  return {
    ...p,
    sets: Math.max(1, Math.round(p.sets * deloadRules.setsMultiplier)),
    rir: [deloadRules.rir, deloadRules.rir],
  };
}

export function resolvePlanDay(
  date: IsoDate,
  level: PortionLevel,
  opts: { startDate?: IsoDate; dietBreak?: boolean } = {},
): PlanDay {
  const startDate = opts.startDate ?? baseline.startDate;
  const phase1End = phase1EndFor(startDate);
  const week = planWeek(date, startDate);
  const status: PlanStatus = date < startDate ? "pre_start" : date > phase1End ? "phase2" : "phase1";
  const isDeload = status === "phase1" && deloadWeeks.includes(week);

  const wd = weekdayOf(date);
  const base = weeklySchedule[wd];
  const schedule: ScheduleDay = { ...base, cardio: cardioForLevel(base.cardio, level) };

  let session: SessionTemplate | null = base.session ? sessionTemplates[base.session] : null;
  if (session && isDeload) {
    session = { ...session, exercises: session.exercises.map(applyDeload) };
  }

  return {
    date,
    phase1End,
    status,
    week,
    totalWeeks: baseline.phase1Weeks,
    daysUntilStart: Math.max(0, daysBetween(date, startDate)),
    isDeload,
    schedule,
    session,
    meals: mealsForLevel(level, undefined, opts.dietBreak),
    recovery: recoveryText[base.recovery],
    isSunday: wd === "sun",
    isSaturday: wd === "sat",
    isFriday: wd === "fri",
    targets: dailyTargets,
  };
}
