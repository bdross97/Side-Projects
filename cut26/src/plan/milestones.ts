import type { Milestone } from "./types";

// Weight checks are relative to the actual starting weight entered on day 1,
// so nothing here hardcodes a body weight except the Phase 2 target.

export const milestones: Milestone[] = [
  {
    key: "day1",
    week: 1,
    date: "2026-12-01",
    title: "Day 1: baseline",
    checks: [{ kind: "text", text: "Baseline weight, waist, and 3 photos logged." }],
  },
  {
    key: "week2",
    week: 2,
    date: "2026-12-13",
    title: "Week 2: habits locked",
    checks: [
      { kind: "text", text: "14 of 14 morning weigh-ins." },
      { kind: "text", text: "Every workout logged." },
      { kind: "text", text: "Lights out 11:30 on 5 of 7 nights." },
    ],
  },
  {
    key: "week4",
    week: 4,
    date: "2026-12-27",
    title: "Week 4: through Christmas",
    checks: [
      { kind: "text", text: "Within +1 lb of your pre-holiday 7-day average." },
      { kind: "weight_down", minLb: 5, maxLb: 7 },
    ],
  },
  {
    key: "week6",
    week: 6,
    date: "2027-01-10",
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
    date: "2027-01-17",
    title: "Week 7: deload",
    checks: [{ kind: "text", text: "Fewer sets, same weights, RIR 3. Recover and come back strong." }],
  },
  {
    key: "week9",
    week: 9,
    date: "2027-01-31",
    title: "Week 9",
    checks: [
      { kind: "weight_down", minLb: 11, maxLb: 13 },
      { kind: "waist_down", minIn: 2.5, maxIn: 2.5 },
      { kind: "bench", weightLb: [145, 150], reps: 8 },
    ],
  },
  {
    key: "week13",
    week: 13,
    date: "2027-02-28",
    title: "Week 13: Phase 1 done",
    checks: [
      { kind: "weight_range_from_start", pctPerWeekMin: 0.5, pctPerWeekMax: 1.0 },
      { kind: "waist_down", minIn: 3, maxIn: 4 },
      { kind: "bench", weightLb: 155, reps: 8 },
      { kind: "text", text: "Upper abs visible in good lighting." },
    ],
  },
  {
    key: "phase2",
    week: "phase2",
    date: "2027-05-31",
    title: "Phase 2: full abs",
    checks: [
      { kind: "weight_absolute", minLb: 190, maxLb: 195 },
      { kind: "text", text: "Full abs. Then plan a lean gain." },
    ],
  },
];
