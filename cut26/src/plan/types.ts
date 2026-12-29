// Shared types for everything under /src/plan. Edit the content files, not these
// types, unless you are adding a new kind of field.

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type Muscle =
  | "chest"
  | "upper_back"
  | "lats"
  | "front_delts"
  | "side_delts"
  | "rear_delts"
  | "biceps"
  | "triceps"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "abs"
  | "obliques";

/** How load is entered for an exercise. */
export type LoadType =
  | "barbell" // +5 lb steps
  | "machine" // +5 lb steps
  | "cable" // +5 lb steps
  | "dumbbell" // next dumbbell up (+5 lb per hand)
  | "bodyweight" // assist logged as negative weight
  | "plate"; // plate or vest added to a hold

export interface SwapOption {
  key: string;
  name: string;
  /** True when history should carry over (same movement pattern, same loading). */
  sameMovement: boolean;
}

export interface Exercise {
  key: string;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  load: LoadType;
  /** 1 to 2 line form cue. */
  cue: string;
  swaps: SwapOption[];
  /** Reps are counted per side (split squat, single-arm row, woodchop). */
  perSide?: boolean;
  /** Rep range is in seconds instead of reps (planks). */
  timed?: boolean;
  /** Suggested load the first time this exercise is ever done. */
  startingSuggestion?: { weightLb: number; reps: number };
}

export interface Prescription {
  exerciseKey: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** Target reps in reserve. Default 1 to 2. */
  rir?: [number, number];
  /** Exercises sharing a superset id are done back to back. */
  superset?: string;
  note?: string;
}

export type SessionKey = "upper_a" | "lower_a" | "upper_b" | "lower_b" | "upper_c";

export interface SessionTemplate {
  key: SessionKey;
  name: string;
  focus: string;
  minutes: number;
  exercises: Prescription[];
}

export type DayKind = "lift" | "recovery" | "rest";

export interface ScheduleDay {
  day: Weekday;
  kind: DayKind;
  session?: SessionKey;
  /** Short label for the day when there is no lifting session. */
  label: string;
  timing?: "after_work" | "morning";
  cardio: CardioPrescription;
  recovery: RecoveryKey;
}

export interface CardioPrescription {
  kind: "stairmaster" | "incline_walk_or_steps" | "steps_only";
  minutes?: number;
  text: string;
}

export type RecoveryKey =
  | "sauna"
  | "contrast"
  | "sauna_then_plunge_later"
  | "optional_plunge"
  | "none";

export type MealSlotKey =
  | "morning"
  | "meal1"
  | "meal2"
  | "post_workout"
  | "dinner"
  | "evening_snack";

export interface MealOption {
  key: string;
  name: string;
  portions: string[];
  proteinG: number | [number, number];
  note: string;
  /** Dinner only: the starch choice, which Level -2 cuts in half. */
  starchChoices?: string[];
  /** Shakes and milk: fine up to 30 min before bed. */
  liquid?: boolean;
  /** Rough calories, for reference only. Never logged. */
  calories?: number;
  /** Optional extra the user can toggle on when logging. */
  addOn?: { key: string; label: string; proteinG: number; calories: number };
  /** Batch-cooked food: how many servings one log uses from stock. */
  stock?: { key: "pancakes"; servings: number };
}

export interface MealSlot {
  key: MealSlotKey;
  name: string;
  time: string;
  /** Default clock time the day scheduler starts from, "09:00". */
  defaultTime: string;
  options: MealOption[];
  /** Copy shown when the slot repeats options from another slot. */
  optionsNote?: string;
}

export type PortionLevel = -3 | -2 | -1 | 0 | 1;

export interface PortionLevelDef {
  level: PortionLevel;
  name: string;
  summary: string;
}

export interface Milestone {
  key: string;
  week: number | "phase2";
  /** Only for milestones outside the 13 weeks. Others use the Sunday of `week`. */
  fixedDate?: string;
  title: string;
  checks: MilestoneCheck[];
}

export type MilestoneCheck =
  | { kind: "text"; text: string }
  | { kind: "baseline" }
  | { kind: "weighins_all" }
  | { kind: "holiday_hold"; beforeDate: string; maxGainLb: number }
  | { kind: "weight_down"; minLb: number; maxLb: number }
  | { kind: "weight_absolute"; minLb: number; maxLb: number }
  | { kind: "waist_down"; minIn: number; maxIn: number }
  | { kind: "bench"; weightLb: number; reps: number };
