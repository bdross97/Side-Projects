// Milestone targets and status, all computed from the Day 1 baseline.

import { milestones as config } from "@/plan/milestones";
import type { Milestone, MilestoneCheck } from "@/plan/types";
import { addDays, daysBetween, dateRange, sundayOfWeek, type IsoDate } from "@/lib/time";
import { emaAt, type EmaPoint } from "./trend";

export const BAND_PCT: [number, number] = [0.5, 1.0];

export function milestoneDate(m: Milestone, startDate: IsoDate): IsoDate {
  if (m.fixedDate) return m.fixedDate;
  if (m.key === "day1") return startDate;
  return sundayOfWeek(m.week as number, startDate);
}

/** Target band for a date: weight after losing 0.5% (hi) and 1.0% (lo) per week, compounding. */
export function targetBand(startWeightLb: number, startDate: IsoDate, date: IsoDate): { lo: number; hi: number } {
  const weeks = Math.max(0, daysBetween(startDate, date)) / 7;
  return {
    hi: startWeightLb * Math.pow(1 - BAND_PCT[0] / 100, weeks),
    lo: startWeightLb * Math.pow(1 - BAND_PCT[1] / 100, weeks),
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const fmtLb = (n: number) => `${r1(n)}`;
const fmtIn = (n: number) => `${Math.round(n * 4) / 4}`;

export interface Baseline {
  startDate: IsoDate;
  startWeightLb: number | null;
  startWaistIn: number | null;
}

/** "Goal: 214 to 216 lb" style text for a check, or null for text-only checks. */
export function checkGoal(c: MilestoneCheck, b: Baseline): string | null {
  switch (c.kind) {
    case "weight_down":
      if (b.startWeightLb == null) return `Down ${c.minLb} to ${c.maxLb} lb`;
      return `Goal: ${fmtLb(b.startWeightLb - c.maxLb)} to ${fmtLb(b.startWeightLb - c.minLb)} lb (down ${c.minLb} to ${c.maxLb})`;
    case "waist_down": {
      const span = c.minIn === c.maxIn ? `${c.minIn}` : `${c.minIn} to ${c.maxIn}`;
      if (b.startWaistIn == null) return `Waist down ${span} in`;
      const hi = b.startWaistIn - c.minIn;
      const lo = b.startWaistIn - c.maxIn;
      return lo === hi
        ? `Goal: waist ${fmtIn(hi)} in (down ${span})`
        : `Goal: waist ${fmtIn(lo)} to ${fmtIn(hi)} in (down ${span})`;
    }
    case "weight_absolute":
      return `Goal: ${c.minLb} to ${c.maxLb} lb`;
    case "bench":
      return `Goal: bench ${c.weightLb} x ${c.reps}`;
    case "holiday_hold":
      return `Within +${c.maxGainLb} lb of your pre-holiday average`;
    case "weighins_all":
      return "Every morning weigh-in since Day 1";
    case "baseline":
      return "Baseline weight and waist logged";
    case "text":
      return null;
  }
}

export interface MilestoneContext extends Baseline {
  today: IsoDate;
  ema: EmaPoint[];
  weighInDates: Set<IsoDate>;
  waists: { date: IsoDate; waistIn: number; fasted?: boolean }[];
  /** Best bench sets with dates. */
  benchSets: { date: IsoDate; weightLb: number; reps: number }[];
}

export type MilestoneStatus = "upcoming" | "hit" | "missed" | "open";

export interface CheckResult {
  goal: string | null;
  text?: string;
  pass: boolean | null; // null = can't judge
  detail?: string;
}

function evalCheck(c: MilestoneCheck, date: IsoDate, ctx: MilestoneContext): CheckResult {
  const goal = checkGoal(c, ctx);
  switch (c.kind) {
    case "text":
      return { goal: null, text: c.text, pass: null };
    case "baseline":
      return {
        goal,
        pass: ctx.startWeightLb != null && ctx.startWaistIn != null,
        detail: ctx.startWeightLb == null ? "No baseline yet." : undefined,
      };
    case "weighins_all": {
      const days = dateRange(ctx.startDate, date);
      const have = days.filter((d) => ctx.weighInDates.has(d)).length;
      return { goal, pass: have === days.length, detail: `${have} of ${days.length} weigh-ins.` };
    }
    case "holiday_hold": {
      const before = emaAt(ctx.ema, c.beforeDate);
      const after = emaAt(ctx.ema, date);
      if (before == null || after == null) return { goal, pass: null, detail: "Not enough weigh-ins." };
      const gain = after - before;
      return {
        goal,
        pass: gain <= c.maxGainLb,
        detail: `${gain >= 0 ? "+" : ""}${r1(gain)} lb vs pre-holiday.`,
      };
    }
    case "weight_down": {
      const now = emaAt(ctx.ema, date);
      if (ctx.startWeightLb == null || now == null) return { goal, pass: null, detail: "Not enough weigh-ins." };
      const down = ctx.startWeightLb - now;
      return { goal, pass: down >= c.minLb, detail: `Down ${r1(down)} lb (7-day avg ${r1(now)}).` };
    }
    case "weight_absolute": {
      const now = emaAt(ctx.ema, date);
      if (now == null) return { goal, pass: null, detail: "Not enough weigh-ins." };
      return { goal, pass: now <= c.maxLb, detail: `7-day avg ${r1(now)} lb.` };
    }
    case "waist_down": {
      // A fed tape reading doesn't count when a fasted one is within 3 days of it.
      const near = (a: IsoDate, b: IsoDate) => a >= addDays(b, -3) && a <= addDays(b, 3);
      const usable = ctx.waists.filter(
        (x) => x.fasted !== false || !ctx.waists.some((y) => y.fasted !== false && near(y.date, x.date)),
      );
      const w = usable.filter((x) => x.date <= date && x.date >= addDays(date, -7)).at(-1);
      if (ctx.startWaistIn == null || !w) return { goal, pass: null, detail: "No waist measurement that week." };
      const down = ctx.startWaistIn - w.waistIn;
      return { goal, pass: down >= c.minIn, detail: `Waist down ${fmtIn(down)} in.` };
    }
    case "bench": {
      const ok = ctx.benchSets.some((s) => s.date <= date && s.weightLb >= c.weightLb && s.reps >= c.reps);
      const best = ctx.benchSets
        .filter((s) => s.date <= date && s.reps >= c.reps)
        .reduce((m, s) => Math.max(m, s.weightLb), 0);
      return { goal, pass: ok, detail: best ? `Best: ${best} x ${c.reps}+.` : "No bench logged." };
    }
  }
}

export interface MilestoneView {
  key: string;
  title: string;
  date: IsoDate;
  week: number | "phase2";
  status: MilestoneStatus;
  checks: CheckResult[];
  reason: string | null;
}

export function evaluateMilestone(m: Milestone, ctx: MilestoneContext): MilestoneView {
  const date = milestoneDate(m, ctx.startDate);
  const checks = m.checks.map((c) => evalCheck(c, date, ctx));
  let status: MilestoneStatus;
  let reason: string | null = null;
  if (ctx.today < date && m.key !== "day1") {
    status = "upcoming";
  } else {
    const judged = checks.filter((c) => c.pass !== null);
    if (judged.length === 0) status = ctx.today < date ? "upcoming" : "open";
    else if (judged.every((c) => c.pass)) status = "hit";
    else if (m.key === "day1" && ctx.today <= date) status = "upcoming";
    else {
      status = "missed";
      reason = judged
        .filter((c) => !c.pass)
        .map((c) => c.detail)
        .filter(Boolean)
        .join(" ");
    }
  }
  return { key: m.key, title: m.title, date, week: m.week, status, checks, reason };
}

export function evaluateAll(ctx: MilestoneContext, list: Milestone[] = config): MilestoneView[] {
  return list.map((m) => evaluateMilestone(m, ctx));
}
