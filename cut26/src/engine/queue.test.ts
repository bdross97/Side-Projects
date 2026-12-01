import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSession, type WeekSession } from "./queue";

const START = "2026-12-01";
// Week 2: Mon Dec 7 .. Sun Dec 13. Training days Mon, Tue, Thu, Sat, Sun.
const done = (date: string, templateKey: WeekSession["templateKey"]): WeekSession => ({ date, templateKey, status: "done" });

test("normal week serves the queue in order", () => {
  assert.equal(resolveSession("2026-12-07", START, []).serve, "upper_a");
  const s = [done("2026-12-07", "upper_a")];
  assert.equal(resolveSession("2026-12-08", START, s).serve, "lower_a");
});

test("Week 1 starts Tuesday: 4 days, Upper A first, Upper C dropped", () => {
  const r = resolveSession("2026-12-01", START, []);
  assert.equal(r.serve, "upper_a");
  assert.deepEqual(r.toSkip, ["upper_c"]);
});

test("rest days serve nothing", () => {
  assert.equal(resolveSession("2026-12-09", START, []).serve, null); // Wed
  assert.equal(resolveSession("2026-12-11", START, []).serve, null); // Fri
});

test("skip Monday: Tuesday serves Upper A, lowest priority drops", () => {
  const r = resolveSession("2026-12-08", START, []);
  assert.equal(r.serve, "upper_a");
  assert.equal(r.missedEarlier, true);
  assert.deepEqual(r.toSkip, ["upper_c"]);
});

test("3 skipped sessions: keep by priority, skip the rest, no backlog", () => {
  // Missed Mon, Tue, Thu. Sat and Sun left: Upper A and Upper B survive.
  const r = resolveSession("2026-12-12", START, []);
  assert.equal(r.daysLeft, 2);
  assert.deepEqual(r.toSkip.sort(), ["lower_a", "lower_b", "upper_c"].sort());
  assert.equal(r.serve, "upper_a");
});

test("already-skipped sessions aren't served again", () => {
  const s: WeekSession[] = [
    { date: "2026-12-12", templateKey: "lower_a", status: "skipped" },
    { date: "2026-12-12", templateKey: "lower_b", status: "skipped" },
    { date: "2026-12-12", templateKey: "upper_c", status: "skipped" },
    done("2026-12-12", "upper_a"),
  ];
  const r = resolveSession("2026-12-13", START, s);
  assert.equal(r.serve, "upper_b");
  assert.deepEqual(r.toSkip, []);
});

test("never lower after lower when an upper is available", () => {
  // Mon UA, Tue LA, Thu missed, Sat: queue says UB. Make Sat follow a lower on Fri? Use Sun after Sat lower.
  const s = [done("2026-12-07", "upper_a"), done("2026-12-08", "lower_a"), done("2026-12-12", "lower_b")];
  const r = resolveSession("2026-12-13", START, s);
  // Unfinished: upper_b, upper_c with 1 day left -> priority keeps upper_b.
  assert.equal(r.serve, "upper_b");
  // Direct check of the reorder rule: Tue after a Mon lower.
  const s2 = [done("2026-12-07", "lower_a")];
  const r2 = resolveSession("2026-12-08", START, s2);
  assert.notEqual(r2.serve, "lower_b");
  assert.equal(r2.serve, "upper_a");
});

test("a session already started today is resumed, not replaced", () => {
  const s: WeekSession[] = [{ date: "2026-12-07", templateKey: "upper_a", status: "planned" }];
  const r = resolveSession("2026-12-07", START, s);
  assert.equal(r.serve, "upper_a");
  assert.ok(r.existingToday);
});

test("sessions from other weeks don't count", () => {
  const s = [done("2026-12-05", "upper_a")]; // Week 1
  assert.equal(resolveSession("2026-12-07", START, s).serve, "upper_a");
});
