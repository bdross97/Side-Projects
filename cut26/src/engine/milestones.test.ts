import { test } from "node:test";
import assert from "node:assert/strict";
import { milestones } from "@/plan/milestones";
import { checkGoal, evaluateMilestone, milestoneDate, targetBand, type MilestoneContext } from "./milestones";
import { ema } from "./trend";
import { addDays, dateRange } from "@/lib/time";

const find = (k: string) => milestones.find((m) => m.key === k)!;
const goals = (k: string, w: number, waist: number | null = 40) =>
  find(k)
    .checks.map((c) => checkGoal(c, { startDate: "2026-12-01", startWeightLb: w, startWaistIn: waist }))
    .filter(Boolean);

test("milestone goals from 221.0 lb", () => {
  assert.match(goals("week4", 221)[1]!, /Goal: 214 to 216 lb/);
  assert.match(goals("week6", 221)[0]!, /Goal: 211 to 213 lb/);
  assert.match(goals("week9", 221)[0]!, /Goal: 208 to 210 lb/);
  assert.match(goals("week13", 221)[0]!, /Goal: 202 to 206 lb/);
});

test("milestone goals from 210.0 lb", () => {
  assert.match(goals("week4", 210)[1]!, /Goal: 203 to 205 lb/);
  assert.match(goals("week6", 210)[0]!, /Goal: 200 to 202 lb/);
  assert.match(goals("week9", 210)[0]!, /Goal: 197 to 199 lb/);
  assert.match(goals("week13", 210)[0]!, /Goal: 191 to 195 lb/);
});

test("waist goals from the baseline waist", () => {
  assert.match(goals("week6", 221, 40)[1]!, /waist 38.5 in/);
  assert.match(goals("week9", 221, 40)[1]!, /waist 37.5 in/);
  assert.match(goals("week13", 221, 40)[1]!, /waist 36 to 37 in/);
});

test("no baseline yet: goals fall back to relative text", () => {
  const g = checkGoal({ kind: "weight_down", minLb: 5, maxLb: 7 }, { startDate: "2026-12-01", startWeightLb: null, startWaistIn: null });
  assert.equal(g, "Down 5 to 7 lb");
});

test("milestone dates follow the start date", () => {
  assert.equal(milestoneDate(find("day1"), "2026-12-01"), "2026-12-01");
  assert.equal(milestoneDate(find("week2"), "2026-12-01"), "2026-12-13");
  assert.equal(milestoneDate(find("week4"), "2026-12-01"), "2026-12-27");
  assert.equal(milestoneDate(find("week13"), "2026-12-01"), "2027-02-28");
  // Start a week late and everything moves a week.
  assert.equal(milestoneDate(find("week13"), "2026-12-08"), "2027-03-07");
  assert.equal(milestoneDate(find("phase2"), "2026-12-08"), "2027-05-31");
});

test("target band: 0.5% to 1.0% per week, compounding from start weight", () => {
  const b0 = targetBand(221, "2026-12-01", "2026-12-01");
  assert.equal(b0.hi, 221);
  assert.equal(b0.lo, 221);
  const b13 = targetBand(221, "2026-12-01", "2027-03-02"); // 91 days = 13 weeks
  assert.ok(Math.abs(b13.hi - 221 * 0.995 ** 13) < 1e-9);
  assert.ok(Math.abs(b13.lo - 221 * 0.99 ** 13) < 1e-9);
  const b210 = targetBand(210, "2026-12-01", "2026-12-08");
  assert.ok(Math.abs(b210.hi - 208.95) < 1e-9);
  assert.ok(Math.abs(b210.lo - 207.9) < 1e-9);
});

function ctx(over: Partial<MilestoneContext>): MilestoneContext {
  return {
    startDate: "2026-12-01",
    startWeightLb: 221,
    startWaistIn: 40,
    today: "2027-03-15",
    ema: [],
    weighInDates: new Set(),
    waists: [],
    benchSets: [],
    ...over,
  };
}

test("week 4 hit when the 7-day average is down 5+", () => {
  const pts = dateRange("2026-12-01", "2026-12-27").map((d, i) => ({ date: d, weightLb: 221 - i * 0.3 }));
  const v = evaluateMilestone(find("week4"), ctx({ ema: ema(pts) }));
  // holiday_hold: average dropped across Christmas, so it passes too.
  assert.equal(v.status, "hit");
});

test("week 6 missed explains why", () => {
  const pts = dateRange("2026-12-01", "2027-01-10").map((d) => ({ date: d, weightLb: 218 }));
  const v = evaluateMilestone(find("week6"), ctx({ ema: ema(pts), waists: [{ date: "2027-01-10", waistIn: 39 }] }));
  assert.equal(v.status, "missed");
  assert.match(v.reason!, /Down 3 lb/);
  assert.match(v.reason!, /Waist down 1 in/);
});

test("future milestones stay upcoming", () => {
  const v = evaluateMilestone(find("week9"), ctx({ today: "2026-12-05" }));
  assert.equal(v.status, "upcoming");
});

test("week 2 weigh-in streak counts days since Day 1", () => {
  const all = new Set(dateRange("2026-12-01", "2026-12-13"));
  assert.equal(evaluateMilestone(find("week2"), ctx({ weighInDates: all })).status, "hit");
  all.delete(addDays("2026-12-01", 3));
  const v = evaluateMilestone(find("week2"), ctx({ weighInDates: all }));
  assert.equal(v.status, "missed");
  assert.match(v.reason!, /12 of 13/);
});

test("fed waist reading is ignored when a fasted one is within 3 days", () => {
  const pts = dateRange("2026-12-01", "2027-01-10").map((d) => ({ date: d, weightLb: 211 }));
  const base = { ema: ema(pts) };
  const withFed = evaluateMilestone(find("week6"), ctx({
    ...base,
    waists: [
      { date: "2027-01-08", waistIn: 38.5, fasted: true },
      { date: "2027-01-10", waistIn: 39.5, fasted: false },
    ],
  }));
  assert.equal(withFed.status, "hit");
  const fedOnly = evaluateMilestone(find("week6"), ctx({ ...base, waists: [{ date: "2027-01-10", waistIn: 38.5, fasted: false }] }));
  assert.equal(fedOnly.status, "hit");
});
