// 6a. Weight trend -> portion level. Pure functions only.

import type { PortionLevel } from "@/plan/types";
import { addDays, mondayOf, planWeek, type IsoDate } from "@/lib/time";
import { MAX_LEVEL, MIN_LEVEL } from "./portions";

export const EMA_ALPHA = 0.25;
export const MIN_WEIGH_INS = 4;
export const STALL_PCT = 0.4;
export const FAST_PCT = 1.2;
export const ADHERENCE_GATE_PCT = 75;
export const E1RM_DROP_PCT = 7;
export const FIRST_DECISION_WEEK = 3;

export interface WeighIn {
  date: IsoDate;
  weightLb: number;
  /** Defaults to true. Fed readings are offset down and half-weighted. */
  fasted?: boolean;
}

export interface EmaPoint {
  date: IsoDate;
  /** The reading as logged. */
  weightLb: number;
  /** The value fed into the trend (offset applied for fed-only days). */
  trendLb: number;
  fasted: boolean;
  ema: number;
}

export const DEFAULT_FED_OFFSET_LB = 1.5;
export const FED_WEIGHT = 0.5;

/** Holiday plus the 2 days after it are left out of trend decisions. */
export function excludedDates(holidays: IsoDate[]): Set<IsoDate> {
  const out = new Set<IsoDate>();
  for (const h of holidays) for (let i = 0; i <= 2; i++) out.add(addDays(h, i));
  return out;
}

/**
 * One reading per day for the trend. Fasted wins. A fed-only day counts,
 * adjusted down by `fedOffsetLb`, at half weight in the moving average.
 */
export function dailyReadings(points: WeighIn[], fedOffsetLb = DEFAULT_FED_OFFSET_LB) {
  const byDate = new Map<IsoDate, WeighIn[]>();
  for (const p of points) byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]);
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const fasted = list.find((p) => p.fasted !== false);
      const pick = fasted ?? list[0];
      const isFasted = Boolean(fasted);
      return {
        date,
        weightLb: pick.weightLb,
        trendLb: isFasted ? pick.weightLb : pick.weightLb - fedOffsetLb,
        fasted: isFasted,
        weight: isFasted ? 1 : FED_WEIGHT,
      };
    });
}

/** Exponential moving average (alpha 0.25) over daily readings. Fed-only days move it half as much. */
export function ema(
  points: WeighIn[],
  alpha = EMA_ALPHA,
  exclude: Set<IsoDate> = new Set(),
  fedOffsetLb = DEFAULT_FED_OFFSET_LB,
): EmaPoint[] {
  const out: EmaPoint[] = [];
  let prev: number | null = null;
  for (const p of dailyReadings(points.filter((x) => !exclude.has(x.date)), fedOffsetLb)) {
    const a = alpha * p.weight;
    const v: number = prev == null ? p.trendLb : a * p.trendLb + (1 - a) * prev;
    out.push({ date: p.date, weightLb: p.weightLb, trendLb: p.trendLb, fasted: p.fasted, ema: v });
    prev = v;
  }
  return out;
}

/** EMA value as of a date (latest point on or before it, within `maxGapDays`). */
export function emaAt(points: EmaPoint[], date: IsoDate, maxGapDays = 3): number | null {
  let hit: EmaPoint | null = null;
  for (const p of points) if (p.date <= date) hit = p;
  if (!hit || hit.date < addDays(date, -maxGapDays)) return null;
  return hit.ema;
}

function weekPoints(points: EmaPoint[], monday: IsoDate): EmaPoint[] {
  const sunday = addDays(monday, 6);
  return points.filter((p) => p.date >= monday && p.date <= sunday);
}

function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export interface WeekLoss {
  /** Fasted weigh-ins this week. Decisions need 4. */
  count: number;
  /** All days with a reading, fed included. */
  days: number;
  thisAvg: number | null;
  lastAvg: number | null;
  /** Positive = lost weight, as % of last week's average. */
  lossPct: number | null;
  changeLb: number | null;
}

/** Weekly change = avg(this week's EMA) minus avg(last week's EMA). */
export function weekLoss(points: EmaPoint[], monday: IsoDate): WeekLoss {
  const cur = weekPoints(points, monday);
  const thisAvg = mean(cur.map((p) => p.ema));
  const lastAvg = mean(weekPoints(points, addDays(monday, -7)).map((p) => p.ema));
  const count = cur.filter((p) => p.fasted).length;
  if (thisAvg == null || lastAvg == null) {
    return { count, days: cur.length, thisAvg, lastAvg, lossPct: null, changeLb: null };
  }
  const changeLb = thisAvg - lastAvg;
  return { count, days: cur.length, thisAvg, lastAvg, changeLb, lossPct: (-changeLb / lastAvg) * 100 };
}

export type Decision =
  | "hold"
  | "down"
  | "up"
  | "not_enough_data"
  | "adherence_gate"
  | "cardio_gate"
  | "diet_break";

export interface PortionInput {
  /** The Sunday check-in date. */
  checkinDate: IsoDate;
  startDate: IsoDate;
  level: PortionLevel;
  /** Decision stored for the week being judged (what you ate this week). */
  prevDecision: Decision | "seed" | "override" | null;
  weighIns: WeighIn[];
  holidays: IsoDate[];
  /** Meal adherence for the week being judged, 0 to 100. */
  adherencePct: number | null;
  /** Largest e1RM drop over 3 weeks across tracked lifts, in %. */
  e1rmDropPct: number | null;
  isDeloadWeek: boolean;
  /** At Level -3: % of Stairmaster days where the extra 10 min actually happened. */
  extraCardioPct?: number | null;
  fedOffsetLb?: number;
}

export interface PortionResult {
  level: PortionLevel;
  decision: Decision;
  reason: string;
  /** The level actually eaten next week. A diet break eats at +1. */
  effectiveLevel: PortionLevel;
  lossPct: number | null;
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const lvl = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export function decidePortion(input: PortionInput): PortionResult {
  const { level } = input;
  const keep = (decision: Decision, reason: string, lossPct: number | null = null): PortionResult => ({
    level,
    decision,
    reason,
    effectiveLevel: level,
    lossPct,
  });

  const week = planWeek(input.checkinDate, input.startDate);
  if (week < FIRST_DECISION_WEEK) {
    return keep("hold", `Week ${week} is mostly water and glycogen. No changes until the Week 3 check-in.`);
  }

  const exclude = excludedDates(input.holidays);
  const points = ema(input.weighIns, EMA_ALPHA, exclude, input.fedOffsetLb ?? DEFAULT_FED_OFFSET_LB);
  const monday = mondayOf(input.checkinDate);
  const cur = weekLoss(points, monday);
  if (cur.count < MIN_WEIGH_INS || cur.lossPct == null) {
    const fed = cur.days - cur.count;
    return keep(
      "not_enough_data",
      fed > 0
        ? `Not enough fasted weigh-ins, holding. ${cur.count} fasted this week (${fed} fed), need ${MIN_WEIGH_INS}.`
        : `Hold, not enough data. ${cur.count} usable weigh-ins this week, need ${MIN_WEIGH_INS}.`,
    );
  }
  const loss = cur.lossPct;

  if (input.prevDecision === "diet_break") {
    return keep("hold", `Diet break done. Back to Level ${lvl(level)}. Lost ${fmt(loss)}% this week.`, loss);
  }

  // Previous check-in only counts toward "2 in a row" if it was a real
  // check-in week and the level didn't just change.
  const levelJustChanged = input.prevDecision === "up" || input.prevDecision === "down";
  const prevWeek = week - 1;
  let prevLoss: number | null = null;
  if (prevWeek >= FIRST_DECISION_WEEK && !levelJustChanged) {
    const prev = weekLoss(points, addDays(monday, -7));
    if (prev.count >= MIN_WEIGH_INS) prevLoss = prev.lossPct;
  }

  const e1rmDrop = !input.isDeloadWeek && input.e1rmDropPct != null && input.e1rmDropPct > E1RM_DROP_PCT;
  const tooFast = loss > FAST_PCT && prevLoss != null && prevLoss > FAST_PCT;
  if (e1rmDrop || tooFast) {
    const why = e1rmDrop
      ? `Strength dropped ${fmt(input.e1rmDropPct!)}% over 3 weeks.`
      : `Lost ${fmt(loss)}% this week and ${fmt(prevLoss!)}% last week. Faster than ${FAST_PCT}% costs muscle.`;
    if (level >= MAX_LEVEL) return keep("hold", `${why} Already at Level +1, holding.`, loss);
    const next = (level + 1) as PortionLevel;
    return { level: next, decision: "up", reason: `${why} Up to Level ${lvl(next)}.`, effectiveLevel: next, lossPct: loss };
  }

  const stalled = loss < STALL_PCT && prevLoss != null && prevLoss < STALL_PCT;
  if (stalled) {
    const why = `Lost ${fmt(loss)}% this week and ${fmt(prevLoss!)}% last week. Under ${STALL_PCT}% twice.`;
    if (input.adherencePct != null && input.adherencePct < ADHERENCE_GATE_PCT) {
      return keep(
        "adherence_gate",
        `${why} But meals were ${Math.round(input.adherencePct)}% on plan. Hit the plan first, no cut.`,
        loss,
      );
    }
    if (level <= MIN_LEVEL && input.extraCardioPct != null && input.extraCardioPct < ADHERENCE_GATE_PCT) {
      return keep(
        "cardio_gate",
        `${why} Level -3 adds 10 min to every Stairmaster session, and you got it on ${Math.round(input.extraCardioPct)}% of days. Do the cardio before anything changes.`,
        loss,
      );
    }
    if (level <= MIN_LEVEL) {
      return {
        level,
        decision: "diet_break",
        reason: `${why} Level -3 is the floor. Planned 1-week diet break at maintenance (Level +1 plus extra starch).`,
        effectiveLevel: MAX_LEVEL,
        lossPct: loss,
      };
    }
    const next = (level - 1) as PortionLevel;
    return { level: next, decision: "down", reason: `${why} Down to Level ${lvl(next)}.`, effectiveLevel: next, lossPct: loss };
  }

  if (loss < STALL_PCT) {
    return keep("hold", `Lost ${fmt(loss)}% this week. Under ${STALL_PCT}%, but one slow week isn't a trend. Hold.`, loss);
  }
  if (loss > 1.0) {
    return keep("hold", `Lost ${fmt(loss)}% this week. On the fast side. Hold and watch.`, loss);
  }
  return keep("hold", `Lost ${fmt(loss)}% this week. Right in the ${STALL_PCT} to 1.0% zone. Hold.`, loss);
}
