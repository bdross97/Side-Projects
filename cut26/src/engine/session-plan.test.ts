import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSessionPlan, needsSwapPrompt, owedSets, type FinishedSession } from "./session-plan";
import { bestE1rm, e1rmDropPct, epley, prefill, targetFor, volume } from "./progression";
import { recoveryFlag } from "./recovery";
import { exercises } from "@/plan/workouts";

const plain = (k: Parameters<typeof buildSessionPlan>[0]) => buildSessionPlan(k, { deload: false, reduce: false, history: [] });

function finished(k: Parameters<typeof buildSessionPlan>[0], logged: Record<string, number>, full = true): FinishedSession {
  const plan = plain(k);
  const counts: Record<string, number> = {};
  for (const e of plan.exercises) counts[e.exerciseKey] = full ? e.sets : 0;
  return { date: "2026-12-07", plan, logged: { ...counts, ...logged } };
}

// ---- 6c make-up sets ----

test("skipped bench (3 chest sets) -> +2 make-up chest sets next chest session (cap)", () => {
  const h = [finished("upper_a", { bench_press: 0 })];
  assert.equal(owedSets(h).chest, 3);
  const next = buildSessionPlan("upper_c", { deload: false, reduce: false, history: h });
  const first = next.exercises.find((e) => e.makeupSets > 0)!;
  assert.equal(first.exerciseKey, "incline_machine_press");
  assert.equal(first.makeupSets, 2);
  assert.equal(next.exercises.filter((e) => e.makeupSets > 0).length, 1);
});

test("one short set -> +1 make-up", () => {
  const h = [finished("lower_a", { hack_squat: 2 })];
  const next = buildSessionPlan("lower_b", { deload: false, reduce: false, history: h });
  assert.equal(next.exercises.find((e) => e.exerciseKey === "leg_press")!.makeupSets, 1);
});

test("owed sets wait for a session that trains that muscle", () => {
  const h = [finished("upper_a", { bench_press: 0 }), finished("lower_a", {})];
  assert.equal(owedSets(h).chest, 3);
});

test("training the muscle settles it, even past the cap (no backlog)", () => {
  const h = [finished("upper_a", { bench_press: 0 }), finished("upper_c", {})];
  assert.equal(owedSets(h).chest, 0);
});

test("no make-ups in a deload, and deload cuts 3 sets to 2", () => {
  const h = [finished("upper_a", { bench_press: 0 })];
  const p = buildSessionPlan("upper_c", { deload: true, reduce: false, history: h });
  assert.ok(p.exercises.every((e) => e.makeupSets === 0));
  assert.equal(p.exercises[0].sets, 2);
  assert.deepEqual(p.exercises[0].rir, [3, 3]);
});

test("recovery reduce drops the last set (min 1) and skips make-ups", () => {
  const h = [finished("upper_a", { bench_press: 0 })];
  const p = buildSessionPlan("upper_c", { deload: false, reduce: true, history: h });
  assert.equal(p.exercises[0].sets, 2);
  assert.equal(p.exercises.find((e) => e.exerciseKey === "pec_deck")!.sets, 1);
  assert.ok(p.exercises.every((e) => e.makeupSets === 0));
});

test("swap prompt after 2 skips in a row", () => {
  const once = [finished("upper_a", { cable_fly: 0 })];
  assert.equal(needsSwapPrompt("cable_fly", once), false);
  const twice = [...once, finished("upper_a", { cable_fly: 0 })];
  assert.equal(needsSwapPrompt("cable_fly", twice), true);
  assert.equal(buildSessionPlan("upper_a", { deload: false, reduce: false, history: twice })
    .exercises.find((e) => e.exerciseKey === "cable_fly")!.swapPrompt, true);
});

// ---- 6d progression ----

const bench = exercises.bench_press;
const r = { sets: 3, repMin: 6, repMax: 10 };
const sess = (date: string, sets: [number, number, number | null][]) => ({
  date,
  sets: sets.map(([weightLb, reps, rir]) => ({ weightLb, reps, rir })),
});

test("first time uses the starting suggestion", () => {
  const t = targetFor(r, bench, []);
  assert.equal(t.kind, "first");
  assert.equal(t.weightLb, 135);
  assert.equal(t.reps, 8);
});

test("top of range on all sets at RIR 1+ -> +5 lb, reset to bottom", () => {
  const t = targetFor(r, bench, [sess("d1", [[135, 10, 1], [135, 10, 2], [135, 10, 1]])]);
  assert.equal(t.kind, "add");
  assert.equal(t.weightLb, 140);
  assert.equal(t.reps, 6);
});

test("top of range but one set at failure -> hold", () => {
  const t = targetFor(r, bench, [sess("d1", [[135, 10, 1], [135, 10, 0], [135, 10, 1]])]);
  assert.equal(t.kind, "hold");
});

test("fewer sets than prescribed never progresses", () => {
  const t = targetFor(r, bench, [sess("d1", [[135, 10, 1], [135, 10, 1]])]);
  assert.equal(t.kind, "hold");
});

test("under the bottom 2 sessions running -> ~10% cut", () => {
  const h = [sess("d1", [[155, 5, 0], [155, 5, 0], [155, 4, 0]]), sess("d2", [[155, 5, 0], [155, 4, 0], [155, 4, 0]])];
  const t = targetFor(r, bench, h);
  assert.equal(t.kind, "cut");
  assert.equal(t.weightLb, 140);
});

test("assisted pull-up: cut means more assistance", () => {
  const pr = { sets: 3, repMin: 6, repMax: 10 };
  const h = [sess("d1", [[-40, 4, 0]]), sess("d2", [[-40, 5, 0]])];
  assert.equal(targetFor(pr, exercises.pullup, h).weightLb, -45);
  const up = targetFor(pr, exercises.pullup, [sess("d1", [[-40, 10, 1], [-40, 10, 1], [-40, 10, 1]])]);
  assert.equal(up.weightLb, -35);
});

test("pre-fill repeats last session set by set on a hold", () => {
  const h = [sess("d1", [[135, 9, 1], [135, 8, 1], [135, 7, 2]])];
  const t = targetFor(r, bench, h);
  const p = prefill(r, h, t, 3);
  assert.deepEqual(p.map((s) => s.reps), [9, 8, 7]);
  assert.ok(p.every((s) => s.weightLb === 135));
});

test("pre-fill uses the new load on an add", () => {
  const h = [sess("d1", [[135, 10, 1], [135, 10, 1], [135, 10, 1]])];
  const p = prefill(r, h, targetFor(r, bench, h), 3);
  assert.ok(p.every((s) => s.weightLb === 140 && s.reps === 6));
});

test("epley and e1RM drop", () => {
  assert.ok(Math.abs(epley(135, 8)! - 171) < 1e-9);
  assert.equal(epley(-40, 8), null);
  assert.equal(bestE1rm([sess("d", [[100, 10, 1], [135, 1, 0]])]), 135);
  const byLift = {
    bench_press: [sess("2026-12-07", [[155, 8, 1]]), sess("2026-12-28", [[140, 8, 1]])],
  };
  const drop = e1rmDropPct(byLift, "2027-01-03")!;
  assert.ok(drop > 9 && drop < 10);
  assert.equal(e1rmDropPct({}, "2027-01-03"), null);
  assert.equal(volume([{ weightLb: 100, reps: 10, rir: 1 }, { weightLb: -40, reps: 8, rir: 1 }]), 1000);
});

// ---- 6e recovery ----

test("recovery flag: low energy or 2 short nights", () => {
  assert.equal(recoveryFlag({ sleepHours: 8, energy: 2, soreness: 3 }, null).reduce, true);
  assert.equal(recoveryFlag({ sleepHours: 5.5, energy: 4, soreness: 2 }, { sleepHours: 5, energy: 4, soreness: 2 }).reduce, true);
  assert.equal(recoveryFlag({ sleepHours: 5.5, energy: 4, soreness: 2 }, { sleepHours: 7, energy: 4, soreness: 2 }).reduce, false);
  assert.equal(recoveryFlag(null, null).reduce, false);
  assert.equal(recoveryFlag({ sleepHours: 6, energy: 3, soreness: 5 }, { sleepHours: 5, energy: 3, soreness: 5 }).reduce, false);
});

// ---- explicit exercise state ----

test("explicit skip owes every planned set, even with sets logged", () => {
  const h = finished("lower_a", {}, true);
  h.state = { hanging_leg_raise: "skipped", ab_wheel: "skipped" };
  assert.equal(owedSets([h]).abs, 6);
  const next = buildSessionPlan("lower_b", { deload: false, reduce: false, history: [h] });
  const mu = next.exercises.filter((e) => e.makeupSets > 0);
  assert.deepEqual(mu.map((e) => [e.exerciseKey, e.makeupSets]), [["weighted_plank", 2]]);
});

test("explicit done owes nothing, even with fewer sets logged", () => {
  const h = finished("lower_a", { rdl: 1, leg_extension: 0 });
  h.state = { rdl: "done", leg_extension: "done" };
  const o = owedSets([h]);
  assert.equal(o.hamstrings ?? 0, 0);
  assert.equal(o.quads ?? 0, 0);
});

test("upper sessions don't settle owed abs", () => {
  const h = finished("lower_a", {});
  h.state = { hanging_leg_raise: "skipped", ab_wheel: "skipped" };
  const upper = finished("upper_b", {});
  assert.equal(owedSets([h, upper]).abs, 6);
});

test("an explicit skip counts toward the swap prompt", () => {
  const a = finished("lower_a", {});
  a.state = { ab_wheel: "skipped" };
  const b = finished("lower_a", {});
  b.state = { ab_wheel: "skipped" };
  assert.equal(needsSwapPrompt("ab_wheel", [a, b]), true);
});
