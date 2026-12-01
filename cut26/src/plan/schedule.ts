import type { ScheduleDay, SessionKey, Weekday } from "./types";

export const weeklySchedule: Record<Weekday, ScheduleDay> = {
  mon: {
    day: "mon",
    kind: "lift",
    session: "upper_a",
    label: "Upper A",
    timing: "after_work",
    cardio: { kind: "stairmaster", minutes: 20, text: "Stairmaster 20 min after lifting" },
    recovery: "sauna",
  },
  tue: {
    day: "tue",
    kind: "lift",
    session: "lower_a",
    label: "Lower A + Abs",
    timing: "after_work",
    cardio: { kind: "stairmaster", minutes: 15, text: "Stairmaster 15 min" },
    recovery: "sauna",
  },
  wed: {
    day: "wed",
    kind: "recovery",
    label: "Recovery",
    cardio: {
      kind: "incline_walk_or_steps",
      minutes: 35,
      text: "Incline walk 30 to 40 min, or 8k+ steps outside",
    },
    recovery: "contrast",
  },
  thu: {
    day: "thu",
    kind: "lift",
    session: "upper_b",
    label: "Upper B",
    timing: "after_work",
    cardio: { kind: "stairmaster", minutes: 20, text: "Stairmaster 20 min" },
    recovery: "sauna",
  },
  fri: {
    day: "fri",
    kind: "rest",
    label: "Rest (DJ night)",
    cardio: { kind: "steps_only", text: "Steps only" },
    recovery: "optional_plunge",
  },
  sat: {
    day: "sat",
    kind: "lift",
    session: "lower_b",
    label: "Lower B + Abs",
    timing: "morning",
    cardio: { kind: "stairmaster", minutes: 15, text: "Stairmaster 15 min" },
    recovery: "sauna",
  },
  sun: {
    day: "sun",
    kind: "lift",
    session: "upper_c",
    label: "Upper C (pump)",
    timing: "morning",
    cardio: { kind: "stairmaster", minutes: 20, text: "Stairmaster 20 min" },
    recovery: "sauna_then_plunge_later",
  },
};

/** Order sessions are served in when days get skipped. */
export const sessionQueue: SessionKey[] = ["upper_a", "lower_a", "upper_b", "lower_b", "upper_c"];

/** Which sessions survive when 2+ are missed in a week. */
export const missedSessionPriority: SessionKey[] = [
  "upper_a",
  "upper_b",
  "lower_a",
  "lower_b",
  "upper_c",
];

export const dailyTargets = {
  weekdayGymTime: "15:00",
  /** A session logged after this shows the "protect bedtime" banner. */
  lateSessionAfter: "21:00",
  lightsOut: "23:30",
  steps: 8000,
  caffeineCutoff: "13:00",
};

export const deloadWeeks = [7, 13];

export const deloadRules = {
  setsMultiplier: 2 / 3, // 3 sets -> 2
  rir: 3,
  text: "Deload week. Same exercises and weights, a third fewer sets, stop at 3 reps in reserve. Cardio unchanged.",
};
