// Seed values for Settings. Editable in the app once Settings ships; the DB
// copy wins over these after the first seed.

export const baseline = {
  sex: "male" as const,
  age: 27,
  heightIn: 72,
  timezone: "America/Denver",
  /** A plan day rolls over at this local hour. 2 a.m. still counts as yesterday. */
  dayRolloverHour: 4,

  startDate: "2026-12-01", // Tue
  phase1EndDate: "2027-02-28", // Sun, end of Week 13
  phase1Weeks: 13,
  phase2EndDate: "2027-05-31",

  /** Entered on first launch: morning, fasted, after bathroom. */
  startWeightLb: null as number | null,
  /** Entered on first launch: at belly button, relaxed. */
  startWaistIn: null as number | null,
  /** Doctor's afternoon clothed weight. Reference only. */
  referenceWeightLb: 225,
  expectedStartWeightLb: [221, 222] as [number, number],

  targetLossPctPerWeek: [0.5, 1.0] as [number, number],
  phase1Landing: { weightLb: [203, 207] as [number, number], waistDownIn: [3, 4] as [number, number] },
  phase2Landing: { weightLb: [190, 195] as [number, number] },

  /** Reference only. Calories are never logged. */
  referenceIntake: { kcal: 2200, proteinG: [190, 200] as [number, number] },
};

export type Baseline = typeof baseline;
