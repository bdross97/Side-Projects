import "server-only";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { evaluateAll, milestoneDate, targetBand, type MilestoneView } from "@/engine/milestones";
import { mealsForLevel } from "@/engine/portions";
import { epley } from "@/engine/progression";
import { trainingDays } from "@/engine/queue";
import { ema } from "@/engine/trend";
import { addDays, dateRange, phase1End, planDate, weekdayOf, type IsoDate } from "@/lib/time";
import { milestones } from "@/plan/milestones";
import { weeklySchedule } from "@/plan/schedule";
import { e1rmLifts, exercises } from "@/plan/workouts";
import { allMeasurements, allWeighIns, exerciseHistory, getCardio, getDayLogs, getMealLogs, getSettings, holidayDates, photosFor } from "./store";
import { mealSlots } from "@/plan/meals";

export interface ProgressData {
  startDate: IsoDate;
  endDate: IsoDate;
  today: IsoDate;
  startWeight: number | null;
  startWaist: number | null;
  /** weight = fasted reading, fed = fed-only reading (hollow dot), fedNote for the tooltip. */
  weight: { date: IsoDate; weight: number | null; fed: number | null; fedNote: string | null; avg: number | null; band: [number, number] | null }[];
  milestoneMarks: { date: IsoDate; goal: number; label: string }[];
  waist: { date: IsoDate; waist: number | null; fedWaist: number | null }[];
  e1rm: { key: string; name: string; points: { date: IsoDate; e1rm: number }[] }[];
  heat: { date: IsoDate; workout: number | null; meals: number | null; cardio: number | null; sleep: number | null }[];
  photos: { id: number; date: IsoDate; angle: string }[];
}

export async function getProgress(): Promise<ProgressData> {
  const settings = await getSettings();
  const start = settings.start_date;
  const end = phase1End(start);
  const today = planDate(new Date());
  const [weights, holidays, waists, hist, logs, sessions, photos, meals, cardio] = await Promise.all([
    allWeighIns(),
    holidayDates(),
    allMeasurements(),
    exerciseHistory(e1rmLifts),
    getDayLogs(start, today),
    db()
      .select({ date: schema.sessions.date, status: schema.sessions.status })
      .from(schema.sessions)
      .where(and(gte(schema.sessions.date, start), inArray(schema.sessions.status, ["done", "partial"]))),
    photosFor(),
    getMealLogs(start, today),
    getCardio(start, today),
  ]);

  // Holidays stay as dots but don't move the average.
  const exclude = new Set<IsoDate>();
  for (const h of holidays) for (let i = 0; i <= 2; i++) exclude.add(addDays(h, i));
  const avg = new Map(ema(weights, 0.25, exclude, settings.fed_offset_lb).map((p) => [p.date, p.ema]));
  const fasted = new Map(weights.filter((w) => w.fasted).map((w) => [w.date, w.weightLb]));
  const fedOnly = new Map(weights.filter((w) => !w.fasted && !fasted.has(w.date)).map((w) => [w.date, w]));
  const slotName = (k: string) => mealSlots.find((m) => m.key === k)?.name ?? "a meal";
  const fedNote = (d: IsoDate, at: Date | null) => {
    const before = meals.filter((m) => m.date === d && m.slot !== "morning" && (at == null || m.eatenAt <= at)).at(-1);
    return before ? `Fed, after ${slotName(before.slot)}` : "Fed";
  };
  const sw = settings.start_weight_lb;
  const lastDate = [today, end, weights.at(-1)?.date ?? start].sort().at(-1)!;
  const chartEnd = lastDate > addDays(end, 1) ? lastDate : addDays(end, 1);
  const weight = dateRange(start, chartEnd).map((d) => {
    const b = sw != null && d <= addDays(end, 1) ? targetBand(sw, start, d) : null;
    return {
      date: d,
      weight: fasted.get(d) ?? null,
      fed: fedOnly.get(d)?.weightLb ?? null,
      fedNote: fedOnly.has(d) ? fedNote(d, fedOnly.get(d)!.weighedAt) : null,
      avg: avg.get(d) ?? null,
      band: b ? ([b.lo, b.hi] as [number, number]) : null,
    };
  });

  const milestoneMarks =
    sw == null
      ? []
      : milestones.flatMap((m) =>
          m.checks
            .filter((c) => c.kind === "weight_down")
            .map((c) => ({
              date: milestoneDate(m, start),
              goal: sw - ((c as { minLb: number }).minLb + (c as { maxLb: number }).maxLb) / 2,
              label: m.title,
            })),
        );

  const e1rm = e1rmLifts.map((k) => ({
    key: k,
    name: exercises[k].name,
    points: hist[k]
      .map((s) => ({ date: s.date, e1rm: Math.max(0, ...s.sets.map((x) => epley(x.weightLb, x.reps) ?? 0)) }))
      .filter((p) => p.e1rm > 0)
      .map((p) => ({ ...p, e1rm: Math.round(p.e1rm) })),
  }));

  const byDate = new Map(logs.map((l) => [l.date, l]));
  const mealsBy = new Map<IsoDate, Set<string>>();
  for (const m of meals) mealsBy.set(m.date, new Set([...(mealsBy.get(m.date) ?? []), m.slot]));
  const cardioDone = new Set(cardio.filter((c) => c.completed).map((c) => c.date));
  const done = new Map<IsoDate, string>();
  for (const s of sessions) if (done.get(s.date) !== "done") done.set(s.date, s.status);
  const slots: string[] = mealsForLevel(0).map((s) => s.key);
  const training = new Set<IsoDate>();
  for (let d = start; d <= end; d = addDays(d, 7)) trainingDays(d, start).forEach((t) => training.add(t));
  const heat = dateRange(start, end).map((d) => {
    if (d > today) return { date: d, workout: null, meals: null, cardio: null, sleep: null };
    const log = byDate.get(d);
    const s = done.get(d);
    const lift = weeklySchedule[weekdayOf(d)].kind === "lift";
    return {
      date: d,
      workout: s === "done" ? 1 : s === "partial" ? 0.5 : lift && training.has(d) ? 0 : null,
      meals: slots.filter((k) => mealsBy.get(d)?.has(k)).length / slots.length,
      cardio: weeklySchedule[weekdayOf(d)].cardio.kind === "steps_only" ? null : cardioDone.has(d) ? 1 : 0,
      sleep: log?.sleepHours == null ? null : log.sleepHours >= 7 ? 1 : log.sleepHours >= 6 ? 0.5 : 0,
    };
  });

  return {
    startDate: start,
    endDate: end,
    today,
    startWeight: sw,
    startWaist: settings.start_waist_in,
    weight,
    milestoneMarks,
    waist: waists
      .filter((w) => w.waistIn != null)
      .map((w) => ({ date: w.date, waist: w.fasted ? w.waistIn! : null, fedWaist: w.fasted ? null : w.waistIn! })),
    e1rm,
    heat,
    photos: photos.map((p) => ({ id: p.id, date: p.date, angle: p.angle })),
  };
}

export async function getMilestones(): Promise<{ views: MilestoneView[]; startDate: IsoDate; today: IsoDate; hasBaseline: boolean }> {
  const settings = await getSettings();
  const start = settings.start_date;
  const today = planDate(new Date());
  const [weights, holidays, waists, bench] = await Promise.all([
    allWeighIns(),
    holidayDates(),
    allMeasurements(),
    db()
      .select({ date: schema.sessions.date, weightLb: schema.setLogs.weightLb, reps: schema.setLogs.reps })
      .from(schema.setLogs)
      .innerJoin(schema.sessions, eq(schema.setLogs.sessionId, schema.sessions.id))
      .where(eq(schema.setLogs.exerciseKey, "bench_press"))
      .orderBy(asc(schema.sessions.date)),
  ]);
  const exclude = new Set<IsoDate>();
  for (const h of holidays) for (let i = 0; i <= 2; i++) exclude.add(addDays(h, i));
  const views = evaluateAll({
    today,
    startDate: start,
    startWeightLb: settings.start_weight_lb,
    startWaistIn: settings.start_waist_in,
    ema: ema(weights, 0.25, exclude, settings.fed_offset_lb),
    weighInDates: new Set(weights.map((w) => w.date)),
    waists: waists.filter((w) => w.waistIn != null).map((w) => ({ date: w.date, waistIn: w.waistIn!, fasted: w.fasted })),
    benchSets: bench,
  });
  return { views, startDate: start, today, hasBaseline: settings.start_weight_lb != null };
}
