import { test } from "node:test";
import assert from "node:assert/strict";
import { cardioForLevel, clampLevel, mealsForLevel } from "./portions";
import { resolvePlanDay } from "./today";

const keys = (level: Parameters<typeof mealsForLevel>[0]) => mealsForLevel(level).map((s) => s.key);

test("Level 0 is the base plan", () => {
  assert.deepEqual(keys(0), ["morning", "meal1", "meal2", "post_workout", "dinner", "evening_snack"]);
});

test("Level -1 removes the evening snack only", () => {
  assert.ok(!keys(-1).includes("evening_snack"));
  const dinner = mealsForLevel(-1).find((s) => s.key === "dinner")!;
  assert.equal(dinner.adjustment, undefined);
});

test("Level -2 also halves dinner starch", () => {
  const dinner = mealsForLevel(-2).find((s) => s.key === "dinner")!;
  assert.ok(dinner.options[0].starchChoices!.every((s) => s.startsWith("Half:")));
  assert.ok(!keys(-2).includes("evening_snack"));
});

test("Level -3 keeps -2 meals and adds 10 min to Stairmaster", () => {
  assert.deepEqual(keys(-3), keys(-2));
  const c = cardioForLevel({ kind: "stairmaster", minutes: 20, text: "" }, -3);
  assert.equal(c.minutes, 30);
});

test("Level -3 leaves non-Stairmaster cardio alone", () => {
  const walk = { kind: "incline_walk_or_steps" as const, minutes: 35, text: "walk" };
  assert.deepEqual(cardioForLevel(walk, -3), walk);
});

test("Level +1 adds banana + PB to post-workout and keeps the snack", () => {
  const meals = mealsForLevel(1);
  assert.ok(meals.find((s) => s.key === "post_workout")!.addOn);
  assert.ok(meals.some((s) => s.key === "evening_snack"));
});

test("clampLevel enforces floor -3 and ceiling +1", () => {
  assert.equal(clampLevel(-7), -3);
  assert.equal(clampLevel(4), 1);
  assert.equal(clampLevel(-1), -1);
});

test("resolvePlanDay: deload week cuts 3 sets to 2 at RIR 3", () => {
  // Week 7 Monday = 2027-01-11
  const day = resolvePlanDay("2027-01-11", 0);
  assert.equal(day.isDeload, true);
  const bench = day.session!.exercises.find((e) => e.exerciseKey === "bench_press")!;
  assert.equal(bench.sets, 2);
  assert.deepEqual(bench.rir, [3, 3]);
});

test("resolvePlanDay: pre-start and Phase 2 status", () => {
  assert.equal(resolvePlanDay("2026-11-30", 0).status, "pre_start");
  assert.equal(resolvePlanDay("2026-11-30", 0).daysUntilStart, 1);
  assert.equal(resolvePlanDay("2027-03-01", 0).status, "phase2");
  assert.equal(resolvePlanDay("2027-03-01", 0).isDeload, false);
});

test("resolvePlanDay: Wednesday is recovery with contrast, no session", () => {
  const day = resolvePlanDay("2026-12-02", 0);
  assert.equal(day.session, null);
  assert.match(day.recovery.title, /Contrast/);
});
