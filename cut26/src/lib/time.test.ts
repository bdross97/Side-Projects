import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, isIsoDate, mondayOf, planDate, planWeek, weekdayOf } from "./time";

test("planDate: 2 a.m. Denver counts as the previous day", () => {
  // 2026-12-05 02:00 MST = 09:00 UTC
  assert.equal(planDate(new Date("2026-12-05T09:00:00Z")), "2026-12-04");
});

test("planDate: 4:00 a.m. Denver is the new day", () => {
  assert.equal(planDate(new Date("2026-12-05T11:00:00Z")), "2026-12-05");
});

test("planDate: 11 p.m. Denver is still that day even though UTC rolled over", () => {
  // 2026-12-05 23:00 MST = 2026-12-06 06:00 UTC
  assert.equal(planDate(new Date("2026-12-06T06:00:00Z")), "2026-12-05");
});

test("planDate: handles DST (MDT in summer)", () => {
  // 2027-03-20 03:30 MDT = 09:30 UTC, before rollover
  assert.equal(planDate(new Date("2027-03-20T09:30:00Z")), "2027-03-19");
});

test("planDate: rollover crosses month and year", () => {
  // 2027-01-01 01:00 MST = 08:00 UTC
  assert.equal(planDate(new Date("2027-01-01T08:00:00Z")), "2026-12-31");
});

test("planWeek: Week 1 is the partial week of the Tue start", () => {
  assert.equal(planWeek("2026-11-30"), 0);
  assert.equal(planWeek("2026-12-01"), 1);
  assert.equal(planWeek("2026-12-06"), 1);
  assert.equal(planWeek("2026-12-07"), 2);
});

test("planWeek: milestone Sundays land on the right weeks", () => {
  assert.equal(planWeek("2026-12-13"), 2);
  assert.equal(planWeek("2026-12-27"), 4);
  assert.equal(planWeek("2027-01-10"), 6);
  assert.equal(planWeek("2027-01-31"), 9);
  assert.equal(planWeek("2027-02-28"), 13);
  assert.equal(planWeek("2027-03-01"), 14);
});

test("weekdayOf and mondayOf", () => {
  assert.equal(weekdayOf("2026-12-01"), "tue");
  assert.equal(weekdayOf("2027-02-28"), "sun");
  assert.equal(mondayOf("2026-12-06"), "2026-11-30");
  assert.equal(mondayOf("2026-12-07"), "2026-12-07");
});

test("addDays across DST and leap boundaries", () => {
  assert.equal(addDays("2027-03-13", 1), "2027-03-14");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("isIsoDate rejects junk", () => {
  assert.equal(isIsoDate("2026-12-01"), true);
  assert.equal(isIsoDate("2026-02-30"), false);
  assert.equal(isIsoDate("12/01/2026"), false);
  assert.equal(isIsoDate(undefined), false);
});

import { bedtimeEpoch, formatTime, planDayBounds, zonedEpoch } from "./time";

test("zonedEpoch: Denver wall time to instant, both sides of DST", () => {
  assert.equal(new Date(zonedEpoch("2026-12-03", "15:00")).toISOString(), "2026-12-03T22:00:00.000Z");
  assert.equal(new Date(zonedEpoch("2027-03-20", "15:00")).toISOString(), "2027-03-20T21:00:00.000Z");
  assert.equal(formatTime(zonedEpoch("2026-12-03", "20:20")), "8:20 p.m.");
});

test("plan day runs 4 a.m. to 4 a.m.; 2 a.m. belongs to the previous day", () => {
  const [s, e] = planDayBounds("2026-12-04");
  const twoAm = zonedEpoch("2026-12-05", "02:00");
  assert.ok(twoAm >= s && twoAm < e);
  assert.equal(bedtimeEpoch("2026-12-04", "23:30"), zonedEpoch("2026-12-04", "23:30"));
  assert.equal(bedtimeEpoch("2026-12-04", "00:30"), zonedEpoch("2026-12-05", "00:30"));
});
