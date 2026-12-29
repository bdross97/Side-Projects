import { test } from "node:test";
import assert from "node:assert/strict";
import { mealSlots } from "@/plan/meals";
import { bedtimeEpoch, formatTime, planDayBounds, zonedEpoch } from "@/lib/time";
import { planDay, slotPlans, type LoggedMeal, type ScheduleInput } from "./daySchedule";

const DATE = "2026-12-03"; // Thu, Lower A
const T = (hhmm: string, date = DATE) => zonedEpoch(date, hhmm);
const SLOTS = slotPlans(mealSlots);
const opt = (slot: string, key: string) => SLOTS.find((s) => s.key === slot)!.options.find((o) => o.key === key)!;

function meal(slot: string, key: string, hhmm: string, date = DATE): LoggedMeal {
  const o = opt(slot, key);
  return { slot, optionKey: key, name: o.name, proteinG: o.proteinG, eatenAt: T(hhmm, date), source: "tap" };
}

function input(over: Partial<ScheduleInput>): ScheduleInput {
  const [dayStart, dayEnd] = planDayBounds(over.date ?? DATE);
  return {
    date: DATE,
    now: T("08:00"),
    dayStart,
    dayEnd,
    bedtime: bedtimeEpoch(over.date ?? DATE, "23:30"),
    slots: SLOTS,
    meals: [],
    workout: { startedAt: null, endedAt: null, plannedAt: T("15:00"), minutes: 75 },
    level: 0,
    dayType: "training",
    proteinTarget: 190,
    ...over,
  };
}
const slot = (r: ReturnType<typeof planDay>, k: string) => r.slots.find((s) => s.key === k)!;

test("normal day: everything on time, eaten as planned", () => {
  const r = planDay(
    input({
      now: T("21:05"),
      meals: [
        meal("meal1", "eggs_on_daves", "09:00"),
        meal("meal2", "prep_bowl", "12:30"),
        meal("post_workout", "shake_fruit", "16:20"),
        meal("dinner", "protein_veg_starch", "19:00"),
        meal("evening_snack", "apple_pb", "21:00"),
      ],
      workout: { startedAt: T("15:00"), endedAt: T("16:00"), plannedAt: T("15:00"), minutes: 75 },
    }),
  );
  assert.equal(r.consumed, 45 + 50 + 30 + 50 + 4);
  assert.equal(r.remaining, 190 - 179);
  for (const k of ["meal1", "meal2", "post_workout", "dinner", "evening_snack"]) assert.equal(slot(r, k).status, "eaten");
  assert.equal(r.bedtimeShake?.recommend, false);
  assert.deepEqual(r.notes, []);
});

test("normal day plan from the morning: post-workout ~4:15 to 5:00, dinner 7:00", () => {
  const r = planDay(input({ now: T("08:00") }));
  assert.equal(formatTime(slot(r, "meal1").at), "9:00 a.m.");
  assert.equal(formatTime(slot(r, "meal2").at), "12:30 p.m.");
  const pw = slot(r, "post_workout");
  assert.equal(formatTime(pw.window![0]), "4:15 p.m.");
  assert.equal(formatTime(pw.window![1]), "5:00 p.m.");
  assert.equal(formatTime(slot(r, "dinner").at), "7:00 p.m.");
  assert.equal(formatTime(slot(r, "evening_snack").at), "9:30 p.m.");
});

test("today's real day: late workout, dinner covers post-workout, shake by protein, no snack", () => {
  const r = planDay(
    input({
      now: T("20:30"),
      meals: [
        meal("meal1", "eggs_on_daves", "09:30"),
        meal("meal2", "prep_bowl", "13:00"),
        meal("dinner", "protein_veg_starch", "20:20"),
      ],
      workout: { startedAt: T("18:45"), endedAt: T("20:00"), plannedAt: T("15:00"), minutes: 75 },
    }),
  );
  assert.equal(slot(r, "post_workout").status, "covered");
  assert.equal(slot(r, "post_workout").reason, "Covered by dinner.");
  assert.equal(r.consumed, 145);
  assert.equal(r.bedtimeShake?.recommend, true);
  assert.match(r.bedtimeShake!.reason, /You're at 145 g\. Have the Fairlife before bed to hit 190 g\./);
  const snack = slot(r, "evening_snack");
  assert.equal(snack.option?.key, "fairlife_shake");
  assert.notEqual(snack.option?.key, "apple_pb");
  // 6:45 start after a 1:00 meal: more than 4 hours.
  assert.deepEqual(r.notes, ["Long gap. Eat something small with protein after."]);
});

test("late workout before dinner: dinner doubles as post-workout within 60 min", () => {
  const r = planDay(
    input({
      now: T("20:05"),
      meals: [meal("meal1", "eggs_on_daves", "09:30"), meal("meal2", "prep_bowl", "13:00")],
      workout: { startedAt: T("18:45"), endedAt: T("20:00"), plannedAt: T("15:00"), minutes: 75 },
    }),
  );
  assert.equal(slot(r, "post_workout").status, "skipped");
  const d = slot(r, "dinner");
  assert.equal(d.status, "upcoming");
  assert.equal(formatTime(d.window![1]), "9:00 p.m.");
  assert.equal(r.bedtimeShake, null);
});

test("shake: under 25 g remaining means skip it", () => {
  const r = planDay(
    input({
      now: T("20:00"),
      meals: [
        meal("meal1", "eggs_on_daves", "09:00"),
        meal("meal2", "prep_bowl", "12:30"),
        meal("post_workout", "shake_fruit", "16:20"),
        meal("dinner", "protein_veg_starch", "19:00"),
      ],
      proteinTarget: 190,
    }),
  );
  assert.equal(r.remaining, 15);
  assert.equal(r.bedtimeShake?.recommend, false);
  assert.match(r.bedtimeShake!.reason, /Not needed today\. You're at 175 g of 190 g\./);
  assert.equal(slot(r, "evening_snack").option?.key, "apple_pb");
});

test("alternate options for Meal 1 and Meal 2 change protein totals", () => {
  const r = planDay(
    input({
      now: T("13:00"),
      meals: [meal("meal1", "protein_cereal", "09:00"), meal("meal2", "chicken_wrap", "12:30")],
    }),
  );
  assert.equal(r.consumed, 40 + 50);
  assert.equal(r.remaining, 100);
  assert.equal(slot(r, "meal1").option?.key, "protein_cereal");
  assert.equal(slot(r, "meal2").option?.key, "chicken_wrap");
});

test("Meal 2 won't recommend what you already had", () => {
  const r = planDay(input({ now: T("10:00"), meals: [meal("meal1", "eggs_on_daves", "09:00")] }));
  // Meal 2's default is the prep bowl, which wasn't eaten, so it stays.
  assert.equal(slot(r, "meal2").option?.key, "prep_bowl");
});

test("manual time edit reorders the timeline", () => {
  const m1 = meal("meal1", "eggs_on_daves", "09:00");
  const m2 = { ...meal("meal2", "prep_bowl", "08:15"), source: "manual" as const };
  const r = planDay(input({ now: T("10:00"), meals: [m1, m2] }));
  const eaten = r.timeline.filter((x) => x.kind === "meal" && x.slot.status === "eaten").map((x) => (x.kind === "meal" ? x.slot.key : ""));
  assert.deepEqual(eaten, ["meal2", "meal1"]);
});

test("spacing: next meal 2.5 h after the last one, never in the past", () => {
  const r = planDay(input({ now: T("11:00"), meals: [meal("meal1", "eggs_on_daves", "10:30")] }));
  assert.equal(formatTime(slot(r, "meal2").at), "1:00 p.m.");
  assert.match(slot(r, "meal2").reason!, /Spaced from your last meal/);
});

test("rest day: no workout, no post-workout slot", () => {
  const r = planDay(input({ dayType: "rest", workout: null, now: T("10:00"), meals: [meal("meal1", "eggs_on_daves", "09:00")] }));
  assert.equal(slot(r, "post_workout").status, "skipped");
  assert.match(slot(r, "post_workout").reason!, /Rest day/);
  assert.ok(!r.timeline.some((x) => x.kind === "workout"));
  assert.equal(r.timeline.at(-1)!.kind, "bedtime");
});

test("DJ night: 2:00 a.m. post-gig meal counts toward the previous day", () => {
  const FRI = "2026-12-04";
  const gig: LoggedMeal = { slot: "evening_snack", optionKey: null, name: "Gig box", proteinG: 80, eatenAt: zonedEpoch("2026-12-05", "02:00"), source: "tap" };
  const tooLate: LoggedMeal = { slot: "meal1", optionKey: "eggs_on_daves", name: "Eggs", proteinG: 45, eatenAt: zonedEpoch("2026-12-05", "09:00"), source: "tap" };
  const [dayStart, dayEnd] = planDayBounds(FRI);
  const r = planDay(
    input({
      date: FRI,
      dayStart,
      dayEnd,
      bedtime: bedtimeEpoch(FRI, "03:00"),
      now: zonedEpoch("2026-12-05", "02:10"),
      dayType: "dj",
      workout: null,
      meals: [meal("dinner", "protein_veg_starch", "18:00", FRI), gig, tooLate],
    }),
  );
  assert.equal(r.consumed, 50 + 80);
  assert.equal(slot(r, "evening_snack").status, "eaten");
  assert.equal(slot(r, "evening_snack").option?.name, "Gig box");
});

test("evening snack removed at Level -1", () => {
  const r = planDay(input({ level: -1, now: T("14:00") }));
  assert.equal(slot(r, "evening_snack").status, "skipped");
  assert.match(slot(r, "evening_snack").reason!, /Level -1/);
});

test("no time before bed: snack skipped, slot still visible", () => {
  const r = planDay(
    input({
      now: T("23:10"),
      meals: [meal("meal1", "eggs_on_daves", "09:00"), meal("meal2", "prep_bowl", "12:30"), meal("dinner", "protein_veg_starch", "21:00")],
      dayType: "rest",
      workout: null,
      proteinTarget: 150,
    }),
  );
  assert.equal(slot(r, "evening_snack").status, "skipped");
  assert.equal(r.bedtimeShake?.recommend, false);
});

test("a skipped earlier meal shows as missed once a later one is eaten", () => {
  const r = planDay(input({ now: T("13:00"), meals: [meal("meal2", "prep_bowl", "12:45")] }));
  assert.equal(slot(r, "meal1").status, "missed");
});

test("starting a workout after a short gap: no note", () => {
  const r = planDay(
    input({
      now: T("15:10"),
      meals: [meal("meal2", "prep_bowl", "12:30")],
      workout: { startedAt: T("15:00"), endedAt: null, plannedAt: T("15:00"), minutes: 75 },
    }),
  );
  assert.deepEqual(r.notes, []);
  const wk = r.timeline.find((x) => x.kind === "workout");
  assert.equal(wk?.kind === "workout" && wk.status, "in_progress");
});

test("milk is still fine 30 min before bed when solids aren't", () => {
  const r = planDay(
    input({
      now: T("22:55"),
      meals: [meal("meal1", "eggs_on_daves", "09:00"), meal("meal2", "prep_bowl", "12:30"), meal("dinner", "protein_veg_starch", "21:00")],
      dayType: "rest",
      workout: null,
      proteinTarget: 150,
    }),
  );
  assert.equal(slot(r, "evening_snack").status, "upcoming");
  assert.equal(slot(r, "evening_snack").option?.liquid, true);
});

test("protein pancakes: 57 g breakfast puts the day within 25 g, shake not needed", () => {
  const r = planDay(
    input({
      now: T("20:00"),
      meals: [
        meal("meal1", "protein_pancakes", "09:00"),
        meal("meal2", "prep_bowl", "12:30"),
        meal("post_workout", "shake_fruit", "16:20"),
        meal("dinner", "protein_veg_starch", "19:00"),
      ],
    }),
  );
  assert.equal(r.consumed, 187);
  assert.equal(r.remaining, 3);
  assert.equal(r.bedtimeShake?.recommend, false);
  assert.match(r.bedtimeShake!.reason, /^Not needed today\./);
  const snack = slot(r, "evening_snack");
  assert.notEqual(snack.option?.key, "fairlife_shake");
  assert.match(snack.reason!, /Not needed today/);
});

test("pancake snack at Level -1 still logs and shows as eaten", () => {
  const r = planDay(
    input({
      now: T("21:30"),
      level: -1,
      meals: [meal("dinner", "protein_veg_starch", "19:00"), meal("evening_snack", "protein_pancakes", "21:00")],
    }),
  );
  const snack = slot(r, "evening_snack");
  assert.equal(snack.status, "eaten");
  assert.equal(snack.eaten?.proteinG, 28);
  assert.equal(snack.option?.name, "Protein pancakes, 2 pancakes");
});
