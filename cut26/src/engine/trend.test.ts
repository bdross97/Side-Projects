import { test } from "node:test";
import assert from "node:assert/strict";
import { decidePortion, ema, excludedDates, weekLoss, type PortionInput, type WeighIn } from "./trend";
import { mealAdherence } from "./adherence";
import { addDays, dateRange } from "@/lib/time";

// Week 3 = Mon Dec 14 to Sun Dec 20. Week 4 ends Dec 27, Week 5 ends Jan 3.
const W3_SUN = "2026-12-20";
const W4_SUN = "2026-12-27";
const W5_SUN = "2027-01-03";

/** Daily weigh-ins losing `pctPerWeek` of 220 per week from Nov 30. */
function series(to: string, pctPerWeek: number, start = 220, from = "2026-12-01"): WeighIn[] {
  return dateRange(from, to).map((d, i) => ({ date: d, weightLb: start * (1 - (pctPerWeek / 100) * (i / 7)) }));
}

function input(over: Partial<PortionInput>): PortionInput {
  return {
    checkinDate: W4_SUN,
    startDate: "2026-12-01",
    level: 0,
    prevDecision: "hold",
    weighIns: series(W4_SUN, 0.7),
    holidays: [],
    adherencePct: 90,
    e1rmDropPct: 0,
    isDeloadWeek: false,
    ...over,
  };
}

test("ema: alpha 0.25, first point seeds", () => {
  const e = ema([
    { date: "2026-12-01", weightLb: 200 },
    { date: "2026-12-02", weightLb: 204 },
  ]);
  assert.equal(e[0].ema, 200);
  assert.equal(e[1].ema, 201);
});

test("excludedDates: holiday plus the next 2 days", () => {
  assert.deepEqual([...excludedDates(["2026-12-25"])], ["2026-12-25", "2026-12-26", "2026-12-27"]);
});

test("weeks 1 and 2: never change", () => {
  const r = decidePortion(input({ checkinDate: "2026-12-13", weighIns: series("2026-12-13", 0.1) }));
  assert.equal(r.decision, "hold");
  assert.equal(r.level, 0);
  assert.match(r.reason, /Week 2/);
});

test("fewer than 4 weigh-ins: hold, not enough data", () => {
  const w = series(W4_SUN, 0.1).filter((p) => p.date < "2026-12-21" || p.date > "2026-12-24");
  const r = decidePortion(input({ weighIns: w }));
  assert.equal(r.decision, "not_enough_data");
  assert.match(r.reason, /Hold, not enough data/);
});

test("in the zone: hold", () => {
  const r = decidePortion(input({ weighIns: series(W4_SUN, 0.7) }));
  assert.equal(r.decision, "hold");
  assert.ok(r.lossPct! > 0.4 && r.lossPct! < 1.0);
});

test("stalled 2 check-ins: down one level", () => {
  const r = decidePortion(input({ weighIns: series(W4_SUN, 0.2) }));
  assert.equal(r.decision, "down");
  assert.equal(r.level, -1);
});

test("Week 3 can't be the second of two (Week 2 isn't a check-in)", () => {
  const r = decidePortion(input({ checkinDate: W3_SUN, weighIns: series(W3_SUN, 0.1) }));
  assert.equal(r.decision, "hold");
});

test("level just changed: needs 2 fresh check-ins before moving again", () => {
  const r = decidePortion(input({ prevDecision: "down", level: -1, weighIns: series(W4_SUN, 0.2) }));
  assert.equal(r.decision, "hold");
  assert.equal(r.level, -1);
});

test("adherence gate blocks the cut", () => {
  const r = decidePortion(input({ weighIns: series(W4_SUN, 0.2), adherencePct: 60 }));
  assert.equal(r.decision, "adherence_gate");
  assert.equal(r.level, 0);
  assert.match(r.reason, /Hit the plan first/);
});

test("floor: Level -3 stalled 2 weeks -> diet break, not a deeper cut", () => {
  const r = decidePortion(input({ level: -3, weighIns: series(W4_SUN, 0.2) }));
  assert.equal(r.decision, "diet_break");
  assert.equal(r.level, -3);
  assert.equal(r.effectiveLevel, 1);
  assert.match(r.reason, /diet break at maintenance/);
});

test("after a diet break: back to the stored level", () => {
  const r = decidePortion(input({ level: -3, prevDecision: "diet_break", weighIns: series(W4_SUN, 0.1) }));
  assert.equal(r.decision, "hold");
  assert.equal(r.effectiveLevel, -3);
});

test("too fast 2 check-ins: up one level", () => {
  const r = decidePortion(input({ weighIns: series(W4_SUN, 1.6) }));
  assert.equal(r.decision, "up");
  assert.equal(r.level, 1);
});

test("ceiling: already +1 holds", () => {
  const r = decidePortion(input({ level: 1, weighIns: series(W4_SUN, 1.6) }));
  assert.equal(r.decision, "hold");
  assert.equal(r.level, 1);
});

test("e1RM drop > 7% moves up even when the scale is fine", () => {
  const r = decidePortion(input({ e1rmDropPct: 8 }));
  assert.equal(r.decision, "up");
  assert.match(r.reason, /Strength dropped/);
});

test("deload week ignores the e1RM drop", () => {
  const r = decidePortion(input({ e1rmDropPct: 12, isDeloadWeek: true }));
  assert.equal(r.decision, "hold");
});

test("holiday days are dropped from the trend", () => {
  // Christmas spike of +4 lb on Dec 25 to 27 would read as a gain.
  const w = series(W4_SUN, 0.7).map((p) =>
    p.date >= "2026-12-25" ? { ...p, weightLb: p.weightLb + 4 } : p,
  );
  const withSpike = decidePortion(input({ weighIns: w }));
  const excluded = decidePortion(input({ weighIns: w, holidays: ["2026-12-25"] }));
  assert.ok(withSpike.lossPct! < 0.4);
  assert.ok(excluded.lossPct! > 0.4);
  assert.equal(excluded.decision, "hold");
});

test("holiday leaves too few weigh-ins: not enough data", () => {
  const w = series(W5_SUN, 0.7).filter((p) => p.date < "2026-12-28" || p.date > "2026-12-31");
  const r = decidePortion(input({ checkinDate: W5_SUN, weighIns: w, holidays: ["2027-01-01"] }));
  assert.equal(r.decision, "not_enough_data");
});

test("weekLoss: positive means lost weight", () => {
  const e = ema(series(W4_SUN, 1.0));
  const l = weekLoss(e, "2026-12-21");
  assert.ok(l.lossPct! > 0.8 && l.lossPct! < 1.2);
  assert.equal(l.count, 7);
});

test("adherence: missing days count as zero, holidays excluded", () => {
  const dates = dateRange("2026-12-14", "2026-12-20");
  const slots = ["meal1", "meal2"];
  const logs = dates.slice(0, 5).map((d) => ({ date: d, dayType: "normal", doneSlots: slots }));
  assert.equal(Math.round(mealAdherence(dates, logs, slots)!), 71);
  logs.push({ date: dates[5], dayType: "holiday", doneSlots: [] });
  assert.equal(Math.round(mealAdherence(dates, logs, slots)!), 83);
  assert.equal(mealAdherence([], [], slots), null);
  assert.equal(addDays("2026-12-20", 1), "2026-12-21");
});

// ---- fed / fasted ----
import { dailyReadings } from "./trend";
import { cardioMinutesPct, dayAdherence } from "./adherence";

test("fasted only: trend uses the readings as logged", () => {
  const r = dailyReadings([{ date: "2026-12-01", weightLb: 221, fasted: true }]);
  assert.equal(r[0].trendLb, 221);
  assert.equal(r[0].weight, 1);
});

test("fed only: offset down 1.5 lb and half weight", () => {
  const r = dailyReadings([{ date: "2026-12-01", weightLb: 223, fasted: false }]);
  assert.equal(r[0].trendLb, 221.5);
  assert.equal(r[0].weight, 0.5);
  const e = ema([
    { date: "2026-12-01", weightLb: 220 },
    { date: "2026-12-02", weightLb: 224, fasted: false },
  ]);
  // alpha 0.25 at half weight = 0.125 on (224 - 1.5)
  assert.equal(e[1].ema, 0.125 * 222.5 + 0.875 * 220);
  assert.equal(e[1].fasted, false);
});

test("fed offset is configurable", () => {
  assert.equal(dailyReadings([{ date: "2026-12-01", weightLb: 223, fasted: false }], 2)[0].trendLb, 221);
});

test("both on the same day: the fasted one wins", () => {
  const r = dailyReadings([
    { date: "2026-12-01", weightLb: 223.4, fasted: false },
    { date: "2026-12-01", weightLb: 221.2, fasted: true },
  ]);
  assert.equal(r.length, 1);
  assert.equal(r[0].weightLb, 221.2);
  assert.equal(r[0].fasted, true);
});

test("week of mostly fed weigh-ins: not enough fasted weigh-ins, holding", () => {
  const w = series(W4_SUN, 0.2).map((p) => (p.date >= "2026-12-21" && p.date <= "2026-12-25" ? { ...p, fasted: false } : p));
  const r = decidePortion(input({ weighIns: w }));
  assert.equal(r.decision, "not_enough_data");
  assert.match(r.reason, /Not enough fasted weigh-ins, holding\. 2 fasted this week \(5 fed\)/);
});

test("a fed reading doesn't fake a stall: +2 lb fed spike is mostly absorbed", () => {
  const clean = decidePortion(input({ weighIns: series(W4_SUN, 0.7) }));
  const spiked = series(W4_SUN, 0.7).map((p) => (p.date === "2026-12-27" ? { ...p, weightLb: p.weightLb + 2, fasted: false } : p));
  const r = decidePortion(input({ weighIns: spiked }));
  assert.equal(r.decision, "hold");
  assert.ok(Math.abs(r.lossPct! - clean.lossPct!) < 0.1);
});

test("Level -3 stall without the extra cardio: cardio gate, no diet break", () => {
  const r = decidePortion(input({ level: -3, weighIns: series(W4_SUN, 0.2), extraCardioPct: 40 }));
  assert.equal(r.decision, "cardio_gate");
  assert.equal(r.level, -3);
  assert.match(r.reason, /40% of days/);
  const ok = decidePortion(input({ level: -3, weighIns: series(W4_SUN, 0.2), extraCardioPct: 100 }));
  assert.equal(ok.decision, "diet_break");
});

test("adherence includes cardio days", () => {
  const dates = ["2026-12-14", "2026-12-15"];
  const slots = ["meal1", "meal2"];
  const logs = dates.map((d) => ({ date: d, dayType: "normal", doneSlots: slots }));
  const planned = new Set(dates);
  assert.equal(dayAdherence(dates, logs, slots, planned, []), (4 / 6) * 100);
  assert.equal(dayAdherence(dates, logs, slots, planned, [{ date: dates[0], completed: true, minutes: 20 }]), (5 / 6) * 100);
  assert.equal(
    cardioMinutesPct([{ date: dates[0], minutes: 30 }, { date: dates[1], minutes: 30 }], [
      { date: dates[0], completed: true, minutes: 30 },
      { date: dates[1], completed: true, minutes: 20 },
    ]),
    50,
  );
});
