import "server-only";
import { and, asc, eq, gte, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { doneSlotsFrom } from "@/engine/adherence";
import { evaluateAll, milestoneDate, targetBand, type MilestoneView } from "@/engine/milestones";
import { mealsForLevel } from "@/engine/portions";
import { epley } from "@/engine/progression";
import { trainingDays } from "@/engine/queue";
import { ema } from "@/engine/trend";
import { addDays, dateRange, phase1End, planDate, weekdayOf, type IsoDate } from "@/lib/time";
import { milestones } from "@/plan/milestones";
import { weeklySchedule } from "@/plan/schedule";
import { e1rmLifts, exercises } from "@/plan/workouts";
import { allMeasurements, allWeighIns, exerciseHistory, getDayLogs, getSettings, holidayDates, photosFor } from "./store";

export interface ProgressData {
  startDate: IsoDate;
  endDate: IsoDate;
  today: IsoDate;
  startWeight: number | null;
  startWaist: number | null;
  weight: { date: IsoDate; weight: number | null; avg: number | null; band: [number, number] | null }[];
  milestoneMarks: { date: IsoDate; goal: number; label: string }[];
  waist: { date: IsoDate; waist: number }[];
  e1rm: { key: string; name: string; points: { date: IsoDate; e1rm: number }[] }[];
  heat: { date: IsoDate; workout: number | null; meals: number | null; sleep: number | null }[];
  photos: { id: number; date: IsoDate; angle: string }[];
}

export async function getProgress(): Promise<ProgressData> {
  const settings = await getSettings();
  const start = settings.start_date;
  const end = phase1End(start);
  const today = planDate(new Date());
  const [weights, holidays, waists, hist, logs, sessions, photos] = await Promise.all([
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
  ]);

  // Holidays stay as dots but don't move the average.
  const exclude = new Set<IsoDate>();
  for (const h of holidays) for (let i = 0; i <= 2; i++) exclude.add(addDays(h, i));
  const avg = new Map(ema(weights, 0.25, exclude).map((p) => [p.date, p.ema]));
  const raw = new Map(weights.map((w) => [w.date, w.weightLb]));
  const sw = settings.start_weight_lb;
  const lastDate = [today, end, weights.at(-1)?.date ?? start].sort().at(-1)!;
  const chartEnd = lastDate > addDays(end, 1) ? lastDate : addDays(end, 1);
  const weight = dateRange(start, chartEnd).map((d) => {
    const b = sw != null && d <= addDays(end, 1) ? targetBand(sw, start, d) : null;
    return {
      date: d,
      weight: raw.get(d) ?? null,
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
  const done = new Map<IsoDate, string>();
  for (const s of sessions) if (done.get(s.date) !== "done") done.set(s.date, s.status);
  const slots: string[] = mealsForLevel(0).map((s) => s.key);
  const training = new Set<IsoDate>();
  for (let d = start; d <= end; d = addDays(d, 7)) trainingDays(d, start).forEach((t) => training.add(t));
  const heat = dateRange(start, end).map((d) => {
    if (d > today) return { date: d, workout: null, meals: null, sleep: null };
    const log = byDate.get(d);
    const s = done.get(d);
    const lift = weeklySchedule[weekdayOf(d)].kind === "lift";
    return {
      date: d,
      workout: s === "done" ? 1 : s === "partial" ? 0.5 : lift && training.has(d) ? 0 : null,
      meals: log ? doneSlotsFrom(log.mealsJson).filter((k) => slots.includes(k)).length / slots.length : 0,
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
    waist: waists.filter((w) => w.waistIn != null).map((w) => ({ date: w.date, waist: w.waistIn! })),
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
    ema: ema(weights, 0.25, exclude),
    weighInDates: new Set(weights.map((w) => w.date)),
    waists: waists.filter((w) => w.waistIn != null).map((w) => ({ date: w.date, waistIn: w.waistIn! })),
    benchSets: bench,
  });
  return { views, startDate: start, today, hasBaseline: settings.start_weight_lb != null };
}
