// 5c. Rebuilds the rest of the day around what actually happened: meals eaten
// (and when), the workout's real start/end, bedtime, portion level, day type.
// Pure: instants in, instants out (epoch ms). Formatting happens in the UI.

import type { PortionLevel } from "@/plan/types";
import { formatTime, zonedEpoch, type IsoDate } from "@/lib/time";

const MIN = 60_000;
const H = 60 * MIN;

export const SCHEDULE_RULES = {
  spacing: 2.5 * H,
  minSpacing: 1.5 * H,
  maxSpacing: 4 * H,
  lastSolidBeforeBed: 60 * MIN,
  lastLiquidBeforeBed: 30 * MIN,
  postWorkoutWindow: 60 * MIN,
  coveredByDinner: 90 * MIN,
  longGap: 4 * H,
  shakeMinRemainingG: 25,
  lateWorkoutEnd: "19:00",
  noFruitAfter: "20:30",
  caffeineCutoff: "13:00",
};

export interface MealChoice {
  key: string;
  name: string;
  proteinG: number;
  /** Shakes and milk can go later than solid food. */
  liquid?: boolean;
}

export interface SlotPlan {
  key: string;
  name: string;
  /** Default clock time, "09:00". */
  defaultTime: string;
  options: MealChoice[];
}

export interface LoggedMeal {
  slot: string;
  optionKey: string | null;
  name: string;
  proteinG: number;
  eatenAt: number;
  source: "tap" | "manual";
}

export interface WorkoutTimes {
  startedAt: number | null;
  endedAt: number | null;
  /** Default start if not started yet (3:00 p.m. on weekdays). */
  plannedAt: number | null;
  /** Session + cardio length used to estimate the end. */
  minutes: number;
}

export interface ScheduleInput {
  date: IsoDate;
  now: number;
  dayStart: number;
  dayEnd: number;
  bedtime: number;
  slots: SlotPlan[];
  meals: LoggedMeal[];
  /** Null on rest days and DJ nights without a session. */
  workout: WorkoutTimes | null;
  level: PortionLevel;
  dayType: "training" | "rest" | "dj";
  proteinTarget: number;
}

export type SlotStatus = "eaten" | "upcoming" | "covered" | "skipped" | "missed";

export interface ScheduledSlot {
  key: string;
  name: string;
  status: SlotStatus;
  /** Eaten time, or the start of the recommended window. */
  at: number;
  window?: [number, number];
  option: MealChoice | null;
  eaten?: LoggedMeal;
  /** One plain-English line when something changed the plan. */
  reason?: string;
}

export type TimelineItem =
  | { kind: "meal"; at: number; slot: ScheduledSlot }
  | { kind: "workout"; at: number; end: number; status: "done" | "in_progress" | "planned" }
  | { kind: "bedtime"; at: number };

export interface ScheduleResult {
  consumed: number;
  remaining: number;
  target: number;
  slots: ScheduledSlot[];
  timeline: TimelineItem[];
  notes: string[];
  /** Only decided once dinner is in. */
  bedtimeShake: { recommend: boolean; reason: string } | null;
}

export const SHAKE: MealChoice = { key: "fairlife_shake", name: "Fairlife shake", proteinG: 30, liquid: true };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const g = (n: number) => `${Math.round(n)} g`;

export function planDay(input: ScheduleInput): ScheduleResult {
  const R = SCHEDULE_RULES;
  const at = (hhmm: string) => zonedEpoch(input.date, hhmm);
  const { now, bedtime } = input;
  const meals = input.meals
    .filter((m) => m.eatenAt >= input.dayStart && m.eatenAt < input.dayEnd)
    .sort((a, b) => a.eatenAt - b.eatenAt);
  const bySlot = new Map(meals.map((m) => [m.slot, m]));
  const consumed = meals.reduce((s, m) => s + m.proteinG, 0);
  const remaining = Math.max(0, input.proteinTarget - consumed);
  const eatenKeys = new Set(meals.map((m) => m.optionKey).filter(Boolean));
  const notes: string[] = [];

  // Workout timing: actual if known, else the plan.
  const w = input.dayType === "training" ? input.workout : null;
  let wStart: number | null = null;
  let wEnd: number | null = null;
  let wStatus: "done" | "in_progress" | "planned" | null = null;
  if (w) {
    if (w.startedAt != null) {
      wStart = w.startedAt;
      wEnd = w.endedAt ?? Math.max(now, w.startedAt + w.minutes * MIN);
      wStatus = w.endedAt != null ? "done" : "in_progress";
    } else if (w.plannedAt != null) {
      wStart = Math.max(w.plannedAt, now);
      wEnd = wStart + w.minutes * MIN;
      wStatus = "planned";
    }
    if (w.startedAt != null) {
      const before = meals.filter((m) => m.eatenAt <= w.startedAt! && m.slot !== "morning").at(-1);
      if (!before || w.startedAt - before.eatenAt > R.longGap) {
        notes.push("Long gap. Eat something small with protein after.");
      }
    }
  }
  const lateWorkout = wEnd != null && wEnd > at(R.lateWorkoutEnd);
  const workoutEnded = w?.endedAt != null;

  // Latest slot actually eaten, in plan order. Anything before it that's still open was skipped.
  const lastEatenIdx = Math.max(-1, ...input.slots.map((s, i) => (bySlot.has(s.key) ? i : -1)));

  const out: ScheduledSlot[] = [];
  let cursor: number | null = meals.filter((m) => m.slot !== "morning").at(-1)?.eatenAt ?? null;
  const dinner = bySlot.get("dinner");
  const lateForFruit = now > at(R.noFruitAfter);
  // Decided once dinner is in: one more shake tonight, or not.
  let shake: ScheduleResult["bedtimeShake"] = null;
  if (dinner) {
    shake =
      remaining >= R.shakeMinRemainingG && now <= bedtime - R.lastLiquidBeforeBed
        ? {
            recommend: true,
            reason: `You're at ${g(consumed)}. Have the Fairlife before bed to hit ${g(input.proteinTarget)}.${lateForFruit ? " Skip the fruit this late." : ""}`,
          }
        : {
            recommend: false,
            reason:
              remaining < R.shakeMinRemainingG
                ? `Not needed today. You're at ${g(consumed)} of ${g(input.proteinTarget)}.`
                : "Too close to bed for a shake.",
          };
  }

  const pickOption = (s: SlotPlan): { option: MealChoice; why?: string } => {
    const first = s.options[0];
    if (!eatenKeys.has(first.key)) return { option: first };
    const alt = s.options.find((o) => !eatenKeys.has(o.key)) ?? first;
    return { option: alt, why: alt !== first ? `You already had ${first.name} today.` : undefined };
  };

  /** Recommended time: default, spaced from the last meal, never in the past. Compress when late. */
  const placeSolid = (s: SlotPlan, limit: number): { t: number; why?: string } => {
    const def = at(s.defaultTime);
    let t = cursor == null ? def : clamp(def, cursor + R.spacing, cursor + R.maxSpacing);
    let why: string | undefined;
    if (cursor != null && t !== def) why = `Spaced from your last meal at ${formatTime(cursor)}.`;
    if (t < now) {
      t = now;
      if (def < now) why = "Running behind. Eat when you can.";
    }
    if (t > limit && cursor != null) {
      const tight = Math.max(now, cursor + R.minSpacing);
      if (tight < t) {
        t = tight;
        why = "Running late, so meals are tighter (1.5 h apart).";
      }
    }
    return { t, why };
  };

  for (const [i, s] of input.slots.entries()) {
    const eaten = bySlot.get(s.key);
    if (eaten) {
      const opt = s.options.find((o) => o.key === eaten.optionKey) ?? { key: "custom", name: eaten.name, proteinG: eaten.proteinG };
      out.push({ key: s.key, name: s.name, status: "eaten", at: eaten.eatenAt, option: opt, eaten });
      continue;
    }
    const def = at(s.defaultTime);
    const { option, why: optWhy } = pickOption(s);

    if (s.key === "morning") {
      if (now > at(R.caffeineCutoff)) {
        out.push({ key: s.key, name: s.name, status: "skipped", at: def, option, reason: "Past the 1:00 caffeine cutoff." });
      } else {
        out.push({ key: s.key, name: s.name, status: "upcoming", at: Math.max(def, now), window: [Math.max(def, now), Math.max(def, now) + 90 * MIN], option });
      }
      continue;
    }

    if (s.key === "post_workout") {
      if (wStart == null || wEnd == null) {
        const why = input.dayType === "training" ? "No workout logged yet." : "Rest day. No post-workout meal.";
        out.push({ key: s.key, name: s.name, status: "skipped", at: def, option, reason: why });
        continue;
      }
      if (dinner && workoutEnded && dinner.eatenAt >= wEnd - 15 * MIN && dinner.eatenAt <= wEnd + R.coveredByDinner) {
        out.push({ key: s.key, name: s.name, status: "covered", at: wEnd, option, reason: "Covered by dinner." });
        continue;
      }
      if (lateWorkout) {
        out.push({
          key: s.key,
          name: s.name,
          status: dinner ? "missed" : "skipped",
          at: wEnd,
          option,
          reason: dinner ? "Dinner came more than 90 min after training." : "Late session. Make dinner your post-workout meal, within 60 min.",
        });
        continue;
      }
      if (workoutEnded && now > wEnd + R.postWorkoutWindow) {
        out.push({
          key: s.key,
          name: s.name,
          status: dinner ? "missed" : "skipped",
          at: wEnd,
          option,
          reason: dinner ? "Window passed." : "Window passed. Dinner within 90 min of training covers it.",
        });
        continue;
      }
      const from = Math.max(wEnd, now);
      const to = Math.max(from + 30 * MIN, wEnd + (workoutEnded ? R.postWorkoutWindow : 45 * MIN));
      const moved = Math.abs(from - def) > 20 * MIN;
      out.push({
        key: s.key,
        name: s.name,
        status: "upcoming",
        at: from,
        window: [from, to],
        option,
        reason: moved ? (workoutEnded ? "Within 60 min of finishing." : `Set by your workout${wStatus === "planned" ? " time" : ""}.`) : optWhy,
      });
      cursor = from;
      continue;
    }

    if (s.key === "evening_snack") {
      if (dinner && shake?.recommend) {
        const from = Math.max(now, dinner.eatenAt + 30 * MIN);
        out.push({
          key: s.key,
          name: s.name,
          status: "upcoming",
          at: from,
          window: [from, bedtime - R.lastLiquidBeforeBed],
          option: { ...SHAKE, name: lateForFruit ? "Fairlife shake (no fruit)" : "Fairlife shake + fruit" },
          reason: shake.reason,
        });
        continue;
      }
      if (input.level <= -1) {
        out.push({ key: s.key, name: s.name, status: "skipped", at: def, option, reason: `Removed at Level ${input.level}.` });
        continue;
      }
      const placed = placeSolid(s, bedtime - R.lastSolidBeforeBed);
      if (placed.t > bedtime - R.lastSolidBeforeBed) {
        const liquid = s.options.find((o) => o.liquid);
        if (liquid && placed.t <= bedtime - R.lastLiquidBeforeBed) {
          out.push({ key: s.key, name: s.name, status: "upcoming", at: placed.t, window: [placed.t, bedtime - R.lastLiquidBeforeBed], option: liquid, reason: "Late, so keep it liquid." });
        } else {
          out.push({ key: s.key, name: s.name, status: "skipped", at: placed.t, option, reason: "Skipped: not enough time before bed." });
        }
        continue;
      }
      out.push({
        key: s.key,
        name: s.name,
        status: "upcoming",
        at: placed.t,
        window: [placed.t, Math.min(placed.t + H, bedtime - R.lastSolidBeforeBed)],
        option,
        reason: shake?.reason ?? placed.why ?? optWhy,
      });
      continue;
    }

    // meal1, meal2, dinner
    if (i < lastEatenIdx) {
      out.push({ key: s.key, name: s.name, status: "missed", at: def, option, reason: "Not logged. Tap it if you ate it." });
      continue;
    }
    if (s.key === "dinner" && lateWorkout && wEnd != null) {
      const from = Math.max(now, wEnd);
      out.push({ key: s.key, name: s.name, status: "upcoming", at: from, window: [from, wEnd + H], option, reason: "Late session. Dinner doubles as post-workout. Within 60 min." });
      cursor = from;
      continue;
    }
    const placed = placeSolid(s, bedtime - R.lastSolidBeforeBed);
    const t = Math.min(placed.t, Math.max(now, bedtime - R.lastSolidBeforeBed));
    out.push({
      key: s.key,
      name: s.name,
      status: "upcoming",
      at: t,
      window: [t, t + H],
      option,
      reason: t !== placed.t ? "Eat soon. Last solid food is an hour before bed." : (placed.why ?? optWhy),
    });
    cursor = t;
  }

  const timeline: TimelineItem[] = out.map((slot) => ({ kind: "meal" as const, at: slot.at, slot }));
  if (wStart != null && wEnd != null && wStatus) timeline.push({ kind: "workout", at: wStart, end: wEnd, status: wStatus });
  timeline.push({ kind: "bedtime", at: bedtime });
  const rank = (x: TimelineItem) => (x.kind === "meal" && x.slot.status === "eaten" ? 0 : 1);
  timeline.sort((a, b) => a.at - b.at || rank(a) - rank(b));

  return { consumed, remaining, target: input.proteinTarget, slots: out, timeline, notes, bedtimeShake: shake };
}

/** Slot plans from the meal config. Dinner's protein uses the low end of its range. */
export function slotPlans(slots: { key: string; name: string; defaultTime: string; options: { key: string; name: string; proteinG: number | [number, number]; liquid?: boolean }[] }[]): SlotPlan[] {
  return slots.map((s) => ({
    key: s.key,
    name: s.name,
    defaultTime: s.defaultTime,
    options: s.options.map((o) => ({
      key: o.key,
      name: o.name,
      proteinG: Array.isArray(o.proteinG) ? o.proteinG[0] : o.proteinG,
      liquid: o.liquid,
    })),
  }));
}
