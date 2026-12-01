import type { Milestone } from "./types";

// Weight and waist checks are relative to the baseline entered on Day 1.
// Dates come from the plan week (the Sunday that ends it), so moving the
// start date moves the milestones with it. Only Phase 2 uses absolute numbers.

export const milestones: Milestone[] = [
  {
    key: "day1",
    week: 1,
    title: "Day 1: baseline",
    checks: [
      { kind: "baseline" },
      { kind: "text", text: "3 photos: front, side, back." },
    ],
  },
  {
    key: "week2",
    week: 2,
    title: "Week 2: habits locked",
    checks: [
      { kind: "weighins_all" },
      { kind: "text", text: "Every workout logged." },
      { kind: "text", text: "Lights out 11:30 on 5 of 7 nights." },
    ],
  },
  {
    key: "week4",
    week: 4,
    title: "Week 4: through Christmas",
    checks: [
      { kind: "holiday_hold", beforeDate: "2026-12-23", maxGainLb: 1 },
      { kind: "weight_down", minLb: 5, maxLb: 7 },
    ],
  },
  {
    key: "week6",
    week: 6,
    title: "Week 6",
    checks: [
      { kind: "weight_down", minLb: 8, maxLb: 10 },
      { kind: "waist_down", minIn: 1.5, maxIn: 1.5 },
      { kind: "text", text: "Face visibly leaner in photos." },
    ],
  },
  {
    key: "week7",
    week: 7,
    title: "Week 7: deload",
    checks: [{ kind: "text", text: "Fewer sets, same weights, RIR 3. Recover and come back strong." }],
  },
  {
    key: "week9",
    week: 9,
    title: "Week 9",
    checks: [
      { kind: "weight_down", minLb: 11, maxLb: 13 },
      { kind: "waist_down", minIn: 2.5, maxIn: 2.5 },
      { kind: "bench", weightLb: 145, reps: 8 },
    ],
  },
  {
    key: "week13",
    week: 13,
    title: "Week 13: Phase 1 done",
    checks: [
      { kind: "weight_down", minLb: 15, maxLb: 19 },
      { kind: "waist_down", minIn: 3, maxIn: 4 },
      { kind: "bench", weightLb: 155, reps: 8 },
      { kind: "text", text: "Upper abs visible in good lighting." },
    ],
  },
  {
    key: "phase2",
    week: "phase2",
    fixedDate: "2027-05-31",
    title: "Phase 2: full abs",
    checks: [
      { kind: "weight_absolute", minLb: 190, maxLb: 195 },
      { kind: "text", text: "Full abs. Then plan a lean gain." },
    ],
  },
];
