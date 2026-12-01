import { test } from "node:test";
import assert from "node:assert/strict";
import { checkBaseline, planBaseline, roundWaist, roundWeight } from "./baseline";

const START = "2026-12-01";

test("Day 1 morning: no prompt, saves to Dec 1", () => {
  const p = planBaseline(START, 7, START);
  assert.equal(p.question, null);
  assert.equal(p.auto?.date, START);
  assert.equal(p.auto?.startDate, START);
});

test("Day 1 late in the day: use it, or start tomorrow", () => {
  const p = planBaseline(START, 18, START);
  assert.equal(p.auto, null);
  assert.ok(p.question);
  assert.deepEqual(p.choices.map((c) => c.key), ["today", "tomorrow"]);
  const tomorrow = p.choices[1];
  assert.equal(tomorrow.date, null);
  assert.equal(tomorrow.startDate, "2026-12-02");
});

test("A day late: use today as Day 1, or backdate to Dec 1", () => {
  const p = planBaseline("2026-12-02", 7, START);
  assert.equal(p.question, "Use today as Day 1, or backdate to Dec 1?");
  const [today, back] = p.choices;
  assert.equal(today.key, "today");
  assert.equal(today.date, "2026-12-02");
  assert.equal(today.startDate, "2026-12-02");
  assert.equal(back.key, "planned");
  assert.equal(back.date, START);
  assert.equal(back.startDate, START);
});

test("2 a.m. on Dec 2 is still Dec 1 by plan date, so no prompt in the morning case", () => {
  // planDate already rolled 2 a.m. back to Dec 1; hour 2 < noon.
  const p = planBaseline(START, 2, START);
  assert.equal(p.auto?.date, START);
});

test("Early (before the planned start): ask", () => {
  const p = planBaseline("2026-11-30", 20, START);
  assert.equal(p.auto, null);
  assert.deepEqual(p.choices.map((c) => c.date), ["2026-11-30", START]);
});

test("validation: hard ranges", () => {
  assert.deepEqual(checkBaseline(149, 38).errors, ["Weight must be 150 to 300 lb."]);
  assert.deepEqual(checkBaseline(301, 38).errors, ["Weight must be 150 to 300 lb."]);
  assert.deepEqual(checkBaseline(221, 24.75).errors, ["Waist must be 25 to 60 in."]);
  assert.deepEqual(checkBaseline(221, 60.25).errors, ["Waist must be 25 to 60 in."]);
  assert.equal(checkBaseline(null, null).errors.length, 2);
});

test("validation: odd but legal numbers ask to confirm", () => {
  const ok = checkBaseline(221.4, 40);
  assert.deepEqual(ok, { errors: [], warnings: [] });
  assert.equal(checkBaseline(195, 40).warnings.length, 1);
  assert.equal(checkBaseline(221, 30).warnings.length, 1);
  assert.equal(checkBaseline(150, 25).errors.length, 0);
});

test("rounding: one decimal and quarter inch", () => {
  assert.equal(roundWeight(221.46), 221.5);
  assert.equal(roundWaist(39.6), 39.5);
  assert.equal(roundWaist(39.9), 40);
});
