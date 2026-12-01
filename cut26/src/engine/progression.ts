// 6d. Double progression, pre-fill, e1RM.

import { progressionRules } from "@/plan/workouts";
import type { Exercise } from "@/plan/types";
import { addDays, mondayOf, type IsoDate } from "@/lib/time";

export interface LoggedSet {
  weightLb: number;
  reps: number;
  rir: number | null;
}

export interface PastSession {
  date: IsoDate;
  sets: LoggedSet[];
}

export interface RepRange {
  sets: number;
  repMin: number;
  repMax: number;
}

export type TargetKind = "first" | "add" | "hold" | "cut";

export interface Target {
  kind: TargetKind;
  weightLb: number | null;
  reps: number;
  text: string;
}

const STEP = progressionRules.addLoadLb;
export const roundTo5 = (n: number) => Math.round(n / 5) * 5;

/** Epley. Null for timed holds, assisted, or empty sets. */
export function epley(weightLb: number, reps: number): number | null {
  if (weightLb <= 0 || reps <= 0) return null;
  return reps === 1 ? weightLb : weightLb * (1 + reps / 30);
}

/** All sets hit the top of the range and none were at failure (RIR 1 or more in the tank). */
export function hitTop(s: PastSession, r: RepRange): boolean {
  return (
    s.sets.length >= r.sets &&
    s.sets.every((x) => x.reps >= r.repMax && (x.rir == null || x.rir >= 1))
  );
}

/** Any working set under the bottom of the range. */
export function missedBottom(s: PastSession, r: RepRange): boolean {
  return s.sets.length > 0 && s.sets.some((x) => x.reps < r.repMin);
}

export function targetFor(r: RepRange, ex: Exercise | undefined, history: PastSession[]): Target {
  const unit = ex?.timed ? " sec" : "";
  const withSets = history.filter((h) => h.sets.length > 0);
  const last = withSets.at(-1);
  if (!last) {
    const s = ex?.startingSuggestion;
    return s
      ? { kind: "first", weightLb: s.weightLb, reps: s.reps, text: `First time. Start at ${s.weightLb} x ${s.reps}.` }
      : { kind: "first", weightLb: null, reps: r.repMin, text: `First time. Pick a weight you can do for ${r.repMin} to ${r.repMax}${unit}.` };
  }
  const topWeight = Math.max(...last.sets.map((s) => s.weightLb));
  const prev = withSets.at(-2);

  if (prev && missedBottom(last, r) && missedBottom(prev, r)) {
    const w = roundTo5(topWeight - Math.max(STEP, Math.abs(topWeight) * (progressionRules.failCutPct / 100)));
    return {
      kind: "cut",
      weightLb: w,
      reps: r.repMin,
      text: `Under ${r.repMin}${unit} two sessions running. Drop ~10% to ${w} and build back.`,
    };
  }
  if (hitTop(last, r)) {
    const w = topWeight + STEP;
    return {
      kind: "add",
      weightLb: w,
      reps: r.repMin,
      text: `Hit ${r.repMax}${unit} on every set last time. +${STEP} lb: ${w} x ${r.repMin}.`,
    };
  }
  const bestReps = Math.max(...last.sets.filter((s) => s.weightLb === topWeight).map((s) => s.reps));
  const reps = Math.min(r.repMax, bestReps + 1);
  return {
    kind: "hold",
    weightLb: topWeight,
    reps,
    text: `Same weight. Beat last time: ${topWeight} x ${reps}${unit}, work toward ${r.repMax} on all sets.`,
  };
}

/** Per-set pre-fill. Repeat last session's numbers unless the target changes the load. */
export function prefill(r: RepRange, history: PastSession[], target: Target, setCount: number): LoggedSet[] {
  const last = history.filter((h) => h.sets.length > 0).at(-1);
  return Array.from({ length: setCount }, (_, i) => {
    if (target.kind !== "hold" || !last) {
      return { weightLb: target.weightLb ?? 0, reps: target.reps, rir: 2 };
    }
    const s = last.sets[i] ?? last.sets.at(-1)!;
    return { weightLb: s.weightLb, reps: s.reps, rir: s.rir ?? 2 };
  });
}

export function bestE1rm(history: PastSession[]): number {
  let best = 0;
  for (const h of history) for (const s of h.sets) best = Math.max(best, epley(s.weightLb, s.reps) ?? 0);
  return best;
}

/** Largest % drop in best e1RM: the check-in week vs 3 weeks before, across lifts. */
export function e1rmDropPct(byLift: Record<string, PastSession[]>, checkinDate: IsoDate): number | null {
  const mon = mondayOf(checkinDate);
  const then = addDays(mon, -21);
  const bestIn = (h: PastSession[], from: IsoDate) =>
    bestE1rm(h.filter((s) => s.date >= from && s.date <= addDays(from, 6)));
  let worst: number | null = null;
  for (const h of Object.values(byLift)) {
    const a = bestIn(h, then);
    const b = bestIn(h, mon);
    if (a > 0 && b > 0) {
      const drop = ((a - b) / a) * 100;
      worst = worst == null ? drop : Math.max(worst, drop);
    }
  }
  return worst;
}

export function volume(sets: LoggedSet[]): number {
  return sets.reduce((v, s) => v + Math.max(0, s.weightLb) * s.reps, 0);
}
