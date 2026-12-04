// Builds the session actually served: deload (4), recovery reduce (6e),
// make-up sets (6c), and swap prompts (6c).

import { exercises as catalog, progressionRules, sessionTemplates } from "@/plan/workouts";
import type { Muscle, Prescription, SessionKey } from "@/plan/types";
import { applyDeload } from "./today";

export interface ServedExercise extends Prescription {
  rir: [number, number];
  makeupSets: number;
  swapPrompt: boolean;
}

export interface SessionPlan {
  templateKey: SessionKey;
  deload: boolean;
  reduced: boolean;
  exercises: ServedExercise[];
}

export type ExerciseOutcome = "done" | "skipped";

/** A finished session as the engine sees it. `logged` counts non-make-up sets per planned exercise key. */
export interface FinishedSession {
  date: string;
  plan: SessionPlan;
  logged: Record<string, number>;
  /** Explicit outcome per planned exercise. Overrides the set count. */
  state?: Record<string, ExerciseOutcome>;
}

/** Sets missed for one planned exercise: all of them if skipped, none if marked done. */
export function missedSets(h: FinishedSession, exerciseKey: string, planned: number): number {
  const st = h.state?.[exerciseKey];
  if (st === "skipped") return planned;
  if (st === "done") return 0;
  return Math.max(0, planned - (h.logged[exerciseKey] ?? 0));
}

const wasSkipped = (h: FinishedSession, k: string) =>
  h.state?.[k] === "skipped" || (h.state?.[k] !== "done" && (h.logged[k] ?? 0) === 0);

export const mainMuscle = (exerciseKey: string): Muscle | null => catalog[exerciseKey]?.primary[0] ?? null;

/** Sets still owed per muscle after the given sessions (chronological). */
export function owedSets(history: FinishedSession[]): Partial<Record<Muscle, number>> {
  const owed: Partial<Record<Muscle, number>> = {};
  for (const h of history) {
    // Training a muscle settles whatever it owed (anything over the cap is dropped, no backlog).
    for (const e of h.plan.exercises) {
      const m = mainMuscle(e.exerciseKey);
      if (m) owed[m] = 0;
    }
    for (const e of h.plan.exercises) {
      const m = mainMuscle(e.exerciseKey);
      if (!m) continue;
      const missed = missedSets(h, e.exerciseKey, e.sets);
      owed[m] = (owed[m] ?? 0) + missed;
    }
  }
  return owed;
}

/** Skipped (0 sets) in each of the last 2 sessions that included it. */
export function needsSwapPrompt(exerciseKey: string, history: FinishedSession[]): boolean {
  const withIt = history.filter((h) => h.plan.exercises.some((e) => e.exerciseKey === exerciseKey));
  const last2 = withIt.slice(-2);
  return last2.length === 2 && last2.every((h) => wasSkipped(h, exerciseKey));
}

export function buildSessionPlan(
  templateKey: SessionKey,
  opts: { deload: boolean; reduce: boolean; history: FinishedSession[] },
): SessionPlan {
  const template = sessionTemplates[templateKey];
  const owed = opts.deload ? {} : owedSets(opts.history);
  const placed = new Set<Muscle>();

  const exercises: ServedExercise[] = template.exercises.map((p) => {
    let rx: Prescription = opts.deload ? applyDeload(p) : p;
    if (opts.reduce) rx = { ...rx, sets: Math.max(1, rx.sets - 1) };
    const m = mainMuscle(p.exerciseKey);
    let makeupSets = 0;
    if (m && !placed.has(m) && (owed[m] ?? 0) > 0 && !opts.reduce) {
      makeupSets = Math.min(progressionRules.makeupSetCapPerMuscle, owed[m]!);
      placed.add(m);
    }
    return {
      ...rx,
      rir: rx.rir ?? progressionRules.defaultRir,
      makeupSets,
      swapPrompt: needsSwapPrompt(p.exerciseKey, opts.history),
    };
  });

  return { templateKey, deload: opts.deload, reduced: opts.reduce, exercises };
}
