import type { Exercise, SessionKey, SessionTemplate } from "./types";

// Exercise catalog. Keys are permanent: set_logs reference them, so rename the
// `name`, never the `key`. Abs work is limited to: hanging leg/knee raise, ab
// wheel, cable woodchop, Pallof press, dead bug, weighted plank, captain's
// chair raise. No crunches.

const list: Exercise[] = [
  // Upper A
  {
    key: "incline_db_press",
    name: "Incline dumbbell press",
    primary: ["chest"],
    secondary: ["front_delts", "triceps"],
    load: "dumbbell",
    cue: "30 degree bench, elbows about 45 degrees. Lower for 2 sec, press up and slightly in.",
    swaps: [
      { key: "incline_machine_press", name: "Incline machine press", sameMovement: false },
      { key: "incline_smith_press", name: "Incline Smith press", sameMovement: false },
      { key: "low_incline_db_press", name: "Low incline DB press (15 to 20 deg)", sameMovement: true },
    ],
  },
  {
    key: "chest_supported_row",
    name: "Chest-supported row (T-bar or machine)",
    primary: ["upper_back", "lats"],
    secondary: ["rear_delts", "biceps"],
    load: "machine",
    cue: "Chest glued to the pad. Drive elbows back, squeeze 1 sec, full stretch at the bottom.",
    swaps: [
      { key: "seal_row", name: "DB seal row (flat bench)", sameMovement: true },
      { key: "seated_cable_row", name: "Seated cable row", sameMovement: false },
      { key: "machine_row", name: "Plate-loaded row", sameMovement: true },
    ],
  },
  {
    key: "bench_press",
    name: "Barbell bench press",
    primary: ["chest"],
    secondary: ["triceps", "front_delts"],
    load: "barbell",
    cue: "Shoulder blades pinned, feet planted. Touch low chest, press back toward the rack.",
    startingSuggestion: { weightLb: 135, reps: 8 },
    swaps: [
      { key: "machine_chest_press", name: "Machine chest press", sameMovement: false },
      { key: "smith_bench", name: "Smith bench", sameMovement: true },
      { key: "flat_db_press", name: "Flat dumbbell press", sameMovement: false },
    ],
  },
  {
    key: "lat_pulldown",
    name: "Lat pulldown (neutral or wide)",
    primary: ["lats"],
    secondary: ["biceps", "upper_back"],
    load: "cable",
    cue: "Chest up, pull elbows down to your ribs. Control the bar all the way up.",
    swaps: [
      { key: "machine_pulldown", name: "Machine pulldown", sameMovement: true },
      { key: "assisted_pullup", name: "Assisted pull-up", sameMovement: false },
      { key: "single_arm_pulldown", name: "Single-arm cable pulldown", sameMovement: false },
    ],
  },
  {
    key: "cable_lateral_raise",
    name: "Cable lateral raise",
    primary: ["side_delts"],
    secondary: [],
    load: "cable",
    cue: "Cable behind you, lead with the elbow. Stop at shoulder height, 2 sec down.",
    swaps: [
      { key: "db_lateral_raise", name: "Dumbbell lateral raise", sameMovement: false },
      { key: "machine_lateral_raise", name: "Machine lateral raise", sameMovement: false },
      { key: "lean_away_db_lateral", name: "Lean-away DB lateral raise", sameMovement: false },
    ],
  },
  {
    key: "cable_fly",
    name: "Cable fly (mid height)",
    primary: ["chest"],
    secondary: ["front_delts"],
    load: "cable",
    cue: "Soft elbows, hug a barrel. Big stretch, squeeze hands together for 1 sec.",
    swaps: [
      { key: "pec_deck", name: "Pec deck", sameMovement: false },
      { key: "db_fly", name: "Dumbbell fly", sameMovement: false },
      { key: "low_cable_fly", name: "Low-to-high cable fly", sameMovement: true },
    ],
  },
  {
    key: "triceps_pushdown",
    name: "Triceps rope pushdown",
    primary: ["triceps"],
    secondary: [],
    load: "cable",
    cue: "Elbows pinned to your sides. Split the rope at the bottom, lock out hard.",
    swaps: [
      { key: "bar_pushdown", name: "Straight or V-bar pushdown", sameMovement: true },
      { key: "single_arm_pushdown", name: "Single-arm pushdown", sameMovement: true },
      { key: "dip_machine", name: "Dip machine", sameMovement: false },
    ],
  },

  // Lower A
  {
    key: "hack_squat",
    name: "Hack squat (or Smith squat)",
    primary: ["quads"],
    secondary: ["glutes"],
    load: "machine",
    cue: "Feet mid-platform, knees track over toes. Sit deep, drive up without locking out hard.",
    swaps: [
      { key: "smith_squat", name: "Smith squat", sameMovement: true },
      { key: "pendulum_squat", name: "Pendulum squat", sameMovement: false },
      { key: "leg_press_quad", name: "Leg press (feet low)", sameMovement: false },
    ],
  },
  {
    key: "rdl",
    name: "Romanian deadlift",
    primary: ["hamstrings"],
    secondary: ["glutes", "upper_back"],
    load: "barbell",
    cue: "Soft knees, push hips back until you feel the hamstrings. Bar stays close, flat back.",
    swaps: [
      { key: "db_rdl", name: "Dumbbell RDL", sameMovement: true },
      { key: "smith_rdl", name: "Smith RDL", sameMovement: true },
      { key: "back_extension", name: "45 degree back extension", sameMovement: false },
    ],
  },
  {
    key: "leg_extension",
    name: "Leg extension",
    primary: ["quads"],
    secondary: [],
    load: "machine",
    cue: "Pad on lower shin, squeeze 1 sec at the top, 2 sec down.",
    swaps: [
      { key: "single_leg_extension", name: "Single-leg extension", sameMovement: true },
      { key: "sissy_squat", name: "Assisted sissy squat", sameMovement: false },
      { key: "goblet_squat", name: "Goblet squat (heels raised)", sameMovement: false },
    ],
  },
  {
    key: "seated_leg_curl",
    name: "Seated leg curl",
    primary: ["hamstrings"],
    secondary: ["calves"],
    load: "machine",
    cue: "Lean forward slightly, curl all the way under, control the return.",
    swaps: [
      { key: "lying_leg_curl", name: "Lying leg curl", sameMovement: false },
      { key: "standing_leg_curl", name: "Standing single-leg curl", sameMovement: false },
      { key: "nordic_curl", name: "Assisted Nordic curl", sameMovement: false },
    ],
  },
  {
    key: "standing_calf_raise",
    name: "Standing calf raise",
    primary: ["calves"],
    secondary: [],
    load: "machine",
    cue: "Pause 1 sec in the deep stretch, then rise all the way up on your big toe.",
    swaps: [
      { key: "leg_press_calf_raise", name: "Leg press calf raise", sameMovement: true },
      { key: "smith_calf_raise", name: "Smith calf raise", sameMovement: true },
      { key: "seated_calf_raise", name: "Seated calf raise", sameMovement: false },
    ],
  },
  {
    key: "hanging_leg_raise",
    name: "Hanging knee or leg raise",
    primary: ["abs"],
    secondary: ["obliques"],
    load: "bodyweight",
    cue: "No swinging. Curl the pelvis up at the top, lower for 2 sec.",
    swaps: [
      { key: "captains_chair_raise", name: "Captain's chair raise", sameMovement: true },
      { key: "dead_bug", name: "Dead bug", sameMovement: false },
      { key: "ab_wheel", name: "Ab wheel rollout", sameMovement: false },
    ],
  },
  {
    key: "ab_wheel",
    name: "Ab wheel rollout",
    primary: ["abs"],
    secondary: [],
    load: "bodyweight",
    cue: "Ribs down, glutes tight. Roll only as far as you can without your low back sagging.",
    swaps: [
      { key: "dead_bug", name: "Dead bug", sameMovement: false },
      { key: "weighted_plank", name: "Weighted plank", sameMovement: false },
      { key: "pallof_press", name: "Pallof press", sameMovement: false },
    ],
  },

  // Upper B
  {
    key: "seated_db_shoulder_press",
    name: "Seated dumbbell shoulder press",
    primary: ["front_delts"],
    secondary: ["side_delts", "triceps"],
    load: "dumbbell",
    cue: "Back against the pad, bells start at ear height. Press up, don't clank at the top.",
    swaps: [
      { key: "machine_shoulder_press", name: "Machine shoulder press", sameMovement: false },
      { key: "smith_shoulder_press", name: "Seated Smith press", sameMovement: false },
      { key: "standing_db_press", name: "Standing DB press", sameMovement: true },
    ],
  },
  {
    key: "pullup",
    name: "Pull-up (assisted if needed)",
    primary: ["lats"],
    secondary: ["biceps", "upper_back"],
    load: "bodyweight",
    cue: "Dead hang start, chest to the bar. Log assist as negative weight (e.g. -40).",
    swaps: [
      { key: "assisted_pullup", name: "Assisted pull-up machine", sameMovement: true },
      { key: "lat_pulldown", name: "Lat pulldown", sameMovement: false },
      { key: "chinup", name: "Chin-up", sameMovement: false },
    ],
  },
  {
    key: "machine_chest_press",
    name: "Machine chest press",
    primary: ["chest"],
    secondary: ["triceps", "front_delts"],
    load: "machine",
    cue: "Seat so handles line up with mid chest. Full stretch, press without shrugging.",
    swaps: [
      { key: "flat_db_press", name: "Flat dumbbell press", sameMovement: false },
      { key: "smith_bench", name: "Smith bench", sameMovement: false },
      { key: "hammer_chest_press", name: "Plate-loaded chest press", sameMovement: true },
    ],
  },
  {
    key: "single_arm_cable_row",
    name: "Single-arm cable row",
    primary: ["lats", "upper_back"],
    secondary: ["biceps", "rear_delts"],
    load: "cable",
    perSide: true,
    cue: "Reach long, then pull the elbow to your hip. Slight torso rotation is fine.",
    swaps: [
      { key: "one_arm_db_row", name: "One-arm dumbbell row", sameMovement: false },
      { key: "single_arm_machine_row", name: "Single-arm machine row", sameMovement: true },
      { key: "seated_cable_row", name: "Seated cable row (both arms)", sameMovement: false },
    ],
  },
  {
    key: "db_lateral_raise",
    name: "Dumbbell lateral raise",
    primary: ["side_delts"],
    secondary: [],
    load: "dumbbell",
    cue: "Slight lean forward, raise out not up. Pinkies don't need to tip. Stop at shoulder height.",
    swaps: [
      { key: "cable_lateral_raise", name: "Cable lateral raise", sameMovement: false },
      { key: "machine_lateral_raise", name: "Machine lateral raise", sameMovement: false },
      { key: "seated_db_lateral", name: "Seated DB lateral raise", sameMovement: true },
    ],
  },
  {
    key: "ez_bar_curl",
    name: "EZ bar curl",
    primary: ["biceps"],
    secondary: [],
    load: "barbell",
    cue: "Elbows stay at your sides. No hip swing, lower for 2 sec.",
    swaps: [
      { key: "db_curl", name: "Dumbbell curl", sameMovement: false },
      { key: "cable_curl", name: "Cable curl", sameMovement: false },
      { key: "machine_curl", name: "Machine preacher curl", sameMovement: false },
    ],
  },
  {
    key: "overhead_cable_triceps",
    name: "Overhead cable triceps extension",
    primary: ["triceps"],
    secondary: [],
    load: "cable",
    cue: "Face away from the stack, elbows pointing forward. Deep stretch behind the head.",
    swaps: [
      { key: "overhead_db_extension", name: "Overhead DB extension", sameMovement: true },
      { key: "skull_crusher", name: "EZ bar skull crusher", sameMovement: false },
      { key: "triceps_pushdown", name: "Rope pushdown", sameMovement: false },
    ],
  },

  // Lower B
  {
    key: "leg_press",
    name: "Leg press",
    primary: ["quads", "glutes"],
    secondary: ["hamstrings"],
    load: "machine",
    cue: "Feet shoulder width, mid platform. Lower until hips almost tuck, keep low back on the pad.",
    swaps: [
      { key: "hack_squat", name: "Hack squat", sameMovement: false },
      { key: "smith_squat", name: "Smith squat", sameMovement: false },
      { key: "single_leg_press", name: "Single-leg press", sameMovement: true },
    ],
  },
  {
    key: "bulgarian_split_squat",
    name: "Bulgarian split squat",
    primary: ["quads", "glutes"],
    secondary: ["hamstrings"],
    load: "dumbbell",
    perSide: true,
    cue: "Slight forward lean for glutes. Front foot flat, back knee drops straight down.",
    swaps: [
      { key: "smith_split_squat", name: "Smith split squat", sameMovement: true },
      { key: "walking_lunge", name: "Walking lunge", sameMovement: false },
      { key: "reverse_lunge", name: "Reverse lunge", sameMovement: false },
    ],
  },
  {
    key: "lying_leg_curl",
    name: "Lying leg curl",
    primary: ["hamstrings"],
    secondary: ["calves"],
    load: "machine",
    cue: "Hips pressed into the pad. Curl hard, 2 sec down, don't let the stack touch.",
    swaps: [
      { key: "seated_leg_curl", name: "Seated leg curl", sameMovement: false },
      { key: "standing_leg_curl", name: "Standing single-leg curl", sameMovement: false },
      { key: "swiss_ball_curl", name: "Swiss ball leg curl", sameMovement: false },
    ],
  },
  {
    key: "hip_thrust",
    name: "Hip thrust (machine or barbell)",
    primary: ["glutes"],
    secondary: ["hamstrings"],
    load: "machine",
    cue: "Chin tucked, ribs down. Drive through heels, squeeze 1 sec at the top.",
    swaps: [
      { key: "smith_hip_thrust", name: "Smith hip thrust", sameMovement: true },
      { key: "glute_bridge", name: "Barbell glute bridge", sameMovement: false },
      { key: "cable_pull_through", name: "Cable pull-through", sameMovement: false },
    ],
  },
  {
    key: "seated_calf_raise",
    name: "Seated calf raise",
    primary: ["calves"],
    secondary: [],
    load: "machine",
    cue: "Pause in the stretch, rise all the way, squeeze at the top.",
    swaps: [
      { key: "standing_calf_raise", name: "Standing calf raise", sameMovement: false },
      { key: "leg_press_calf_raise", name: "Leg press calf raise", sameMovement: false },
      { key: "smith_seated_calf", name: "Smith seated calf raise", sameMovement: true },
    ],
  },
  {
    key: "cable_woodchop",
    name: "Cable woodchop",
    primary: ["obliques"],
    secondary: ["abs"],
    load: "cable",
    perSide: true,
    cue: "Arms long, rotate through the torso, not the arms. Pivot the back foot.",
    swaps: [
      { key: "pallof_press", name: "Pallof press", sameMovement: false },
      { key: "captains_chair_raise", name: "Captain's chair raise", sameMovement: false },
      { key: "dead_bug", name: "Dead bug", sameMovement: false },
    ],
  },
  {
    key: "weighted_plank",
    name: "Weighted plank",
    primary: ["abs"],
    secondary: ["obliques"],
    load: "plate",
    timed: true,
    cue: "Plate on upper back, glutes squeezed, ribs pulled down. Straight line head to heel.",
    swaps: [
      { key: "ab_wheel", name: "Ab wheel rollout", sameMovement: false },
      { key: "dead_bug", name: "Dead bug", sameMovement: false },
      { key: "pallof_press", name: "Pallof press", sameMovement: false },
    ],
  },

  // Upper C
  {
    key: "incline_machine_press",
    name: "Incline machine press",
    primary: ["chest"],
    secondary: ["front_delts", "triceps"],
    load: "machine",
    cue: "Handles at upper chest. Smooth reps, chase the pump, no grinding.",
    swaps: [
      { key: "incline_db_press", name: "Incline dumbbell press", sameMovement: false },
      { key: "incline_smith_press", name: "Incline Smith press", sameMovement: false },
      { key: "hammer_incline_press", name: "Plate-loaded incline press", sameMovement: true },
    ],
  },
  {
    key: "pec_deck",
    name: "Pec deck",
    primary: ["chest"],
    secondary: [],
    load: "machine",
    cue: "Handles at chest height, slight elbow bend. Squeeze 1 sec, slow stretch back.",
    swaps: [
      { key: "cable_fly", name: "Cable fly", sameMovement: false },
      { key: "db_fly", name: "Dumbbell fly", sameMovement: false },
      { key: "low_cable_fly", name: "Low-to-high cable fly", sameMovement: false },
    ],
  },
  {
    key: "wide_lat_pulldown",
    name: "Wide-grip lat pulldown",
    primary: ["lats"],
    secondary: ["upper_back", "biceps"],
    load: "cable",
    cue: "Grip just outside shoulders, pull to upper chest. Think elbows into back pockets.",
    swaps: [
      { key: "lat_pulldown", name: "Neutral-grip pulldown", sameMovement: false },
      { key: "machine_pulldown", name: "Machine pulldown", sameMovement: true },
      { key: "assisted_pullup", name: "Assisted pull-up", sameMovement: false },
    ],
  },
  {
    key: "reverse_pec_deck",
    name: "Reverse pec deck (rear delts)",
    primary: ["rear_delts"],
    secondary: ["upper_back"],
    load: "machine",
    cue: "Arms long, sweep wide. Don't squeeze the shoulder blades, let the rear delts do it.",
    swaps: [
      { key: "cable_rear_delt_fly", name: "Cable rear delt fly", sameMovement: false },
      { key: "db_rear_delt_fly", name: "Bent-over DB rear delt fly", sameMovement: false },
      { key: "face_pull", name: "Face pull", sameMovement: false },
    ],
  },
  {
    key: "cable_curl",
    name: "Cable curl",
    primary: ["biceps"],
    secondary: [],
    load: "cable",
    cue: "Step back so there's tension at the bottom. Elbows still, squeeze at the top.",
    swaps: [
      { key: "ez_bar_curl", name: "EZ bar curl", sameMovement: false },
      { key: "db_curl", name: "Dumbbell curl", sameMovement: false },
      { key: "rope_hammer_curl", name: "Rope hammer curl", sameMovement: false },
    ],
  },
];

export const exercises: Record<string, Exercise> = Object.fromEntries(list.map((e) => [e.key, e]));

export const sessionTemplates: Record<SessionKey, SessionTemplate> = {
  upper_a: {
    key: "upper_a",
    name: "Upper A",
    focus: "Chest and back",
    minutes: 60,
    exercises: [
      { exerciseKey: "incline_db_press", sets: 3, repMin: 6, repMax: 10, restSec: 150 },
      { exerciseKey: "chest_supported_row", sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseKey: "bench_press", sets: 3, repMin: 6, repMax: 10, restSec: 150 },
      { exerciseKey: "lat_pulldown", sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseKey: "cable_lateral_raise", sets: 3, repMin: 12, repMax: 20, restSec: 60 },
      { exerciseKey: "cable_fly", sets: 2, repMin: 12, repMax: 15, restSec: 60 },
      { exerciseKey: "triceps_pushdown", sets: 2, repMin: 10, repMax: 15, restSec: 60 },
    ],
  },
  lower_a: {
    key: "lower_a",
    name: "Lower A",
    focus: "Quads + abs",
    minutes: 55,
    exercises: [
      { exerciseKey: "hack_squat", sets: 3, repMin: 8, repMax: 12, restSec: 150 },
      { exerciseKey: "rdl", sets: 3, repMin: 8, repMax: 10, restSec: 150 },
      { exerciseKey: "leg_extension", sets: 2, repMin: 12, repMax: 15, restSec: 90 },
      { exerciseKey: "seated_leg_curl", sets: 3, repMin: 10, repMax: 15, restSec: 90 },
      { exerciseKey: "standing_calf_raise", sets: 3, repMin: 10, repMax: 15, restSec: 60 },
      { exerciseKey: "hanging_leg_raise", sets: 3, repMin: 10, repMax: 15, restSec: 60 },
      { exerciseKey: "ab_wheel", sets: 3, repMin: 6, repMax: 12, restSec: 60 },
    ],
  },
  upper_b: {
    key: "upper_b",
    name: "Upper B",
    focus: "Shoulders, arms, width",
    minutes: 60,
    exercises: [
      { exerciseKey: "seated_db_shoulder_press", sets: 3, repMin: 8, repMax: 10, restSec: 120 },
      { exerciseKey: "pullup", sets: 3, repMin: 6, repMax: 10, restSec: 120 },
      { exerciseKey: "machine_chest_press", sets: 3, repMin: 8, repMax: 12, restSec: 120 },
      { exerciseKey: "single_arm_cable_row", sets: 3, repMin: 10, repMax: 12, restSec: 90 },
      { exerciseKey: "db_lateral_raise", sets: 4, repMin: 12, repMax: 20, restSec: 60 },
      { exerciseKey: "ez_bar_curl", sets: 3, repMin: 8, repMax: 12, restSec: 75 },
      { exerciseKey: "overhead_cable_triceps", sets: 3, repMin: 10, repMax: 15, restSec: 75 },
    ],
  },
  lower_b: {
    key: "lower_b",
    name: "Lower B",
    focus: "Hamstrings, glutes + abs",
    minutes: 50,
    exercises: [
      { exerciseKey: "leg_press", sets: 3, repMin: 10, repMax: 15, restSec: 120 },
      { exerciseKey: "bulgarian_split_squat", sets: 2, repMin: 8, repMax: 10, restSec: 90 },
      { exerciseKey: "lying_leg_curl", sets: 3, repMin: 10, repMax: 12, restSec: 90 },
      { exerciseKey: "hip_thrust", sets: 2, repMin: 10, repMax: 12, restSec: 90 },
      { exerciseKey: "seated_calf_raise", sets: 3, repMin: 12, repMax: 15, restSec: 60 },
      { exerciseKey: "cable_woodchop", sets: 3, repMin: 12, repMax: 12, restSec: 60 },
      { exerciseKey: "weighted_plank", sets: 3, repMin: 30, repMax: 45, restSec: 60 },
    ],
  },
  upper_c: {
    key: "upper_c",
    name: "Upper C",
    focus: "Pump",
    minutes: 45,
    exercises: [
      { exerciseKey: "incline_machine_press", sets: 3, repMin: 10, repMax: 12, restSec: 90 },
      { exerciseKey: "pec_deck", sets: 2, repMin: 12, repMax: 15, restSec: 60 },
      { exerciseKey: "wide_lat_pulldown", sets: 3, repMin: 10, repMax: 12, restSec: 90 },
      { exerciseKey: "reverse_pec_deck", sets: 3, repMin: 15, repMax: 20, restSec: 60 },
      { exerciseKey: "cable_lateral_raise", sets: 3, repMin: 15, repMax: 20, restSec: 60 },
      { exerciseKey: "cable_curl", sets: 3, repMin: 12, repMax: 15, restSec: 60, superset: "arms" },
      { exerciseKey: "triceps_pushdown", sets: 3, repMin: 12, repMax: 15, restSec: 60, superset: "arms" },
    ],
  },
};

export const progressionRules = {
  defaultRir: [1, 2] as [number, number],
  /** Hit top of range on ALL sets at RIR 1 or better -> add load, reset to bottom. */
  addLoadLb: 5,
  /** Missing the bottom of the range 2 sessions running -> suggest this cut. */
  failCutPct: 10,
  makeupSetCapPerMuscle: 2,
};

/** Lifts that get an estimated 1RM (Epley) trend chart. */
export const e1rmLifts = [
  "bench_press",
  "incline_db_press",
  "lat_pulldown",
  "seated_db_shoulder_press",
  "hack_squat",
];

export const benchMilestones = [
  { week: 1, weightLb: 135, reps: 8, label: "Start" },
  { week: 5, weightLb: 145, reps: 8, label: "Week 5" },
  { week: 10, weightLb: 155, reps: 8, label: "Week 10" },
  { week: 13, weightLb: [160, 165] as [number, number], reps: 8, label: "Stretch, Week 13" },
];
