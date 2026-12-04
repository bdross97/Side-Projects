import "server-only";
import { cardioMinutesPct, dayAdherence } from "@/engine/adherence";
import { cardioForLevel, mealsForLevel } from "@/engine/portions";
import { e1rmDropPct } from "@/engine/progression";
import { decidePortion, type Decision, type PortionResult } from "@/engine/trend";
import { addDays, dateRange, mondayOf, weekdayOf, type IsoDate } from "@/lib/time";
import { weeklySchedule } from "@/plan/schedule";
import { e1rmLifts } from "@/plan/workouts";
import type { PortionLevel } from "@/plan/types";
import {
  allWeighIns,
  engineRowFor,
  exerciseHistory,
  getCardio,
  getSettings,
  holidayDates,
  mealLogs,
  upsertEngineRow,
} from "./store";
import { isDeloadDate, levelFrom } from "./today";

/**
 * Sunday check-in: judge the week ending `date` and write next week's level.
 * Returns null when `date` isn't a Sunday (measurements still save).
 */
export async function runCheckin(date: IsoDate): Promise<(PortionResult & { nextWeek: IsoDate }) | null> {
  if (weekdayOf(date) !== "sun") return null;
  const settings = await getSettings();
  const start = settings.start_date;
  if (date < start) return null;

  const [row, weighIns, holidays, history] = await Promise.all([
    engineRowFor(date),
    allWeighIns(),
    holidayDates(),
    exerciseHistory(e1rmLifts),
  ]);
  const current = levelFrom({ ...settings, portion_level_override: null }, row);
  const storedLevel = (row?.portionLevel ?? 0) as PortionLevel;

  const mon = mondayOf(date);
  const weekDates = dateRange(mon < start ? start : mon, date);
  const slots = mealsForLevel(current.level).map((s) => s.key);
  const [meals, cardio] = await Promise.all([mealLogs(weekDates[0], date), getCardio(weekDates[0], date)]);
  const cardioDays = weekDates.filter((d) => weeklySchedule[weekdayOf(d)].cardio.kind !== "steps_only");
  const adherence = dayAdherence(weekDates, meals, slots, new Set(cardioDays), cardio);
  // At Level -3 every Stairmaster session gets +10 min. Did it happen?
  const stairDays = cardioDays
    .map((d) => ({ date: d, rx: cardioForLevel(weeklySchedule[weekdayOf(d)].cardio, -3) }))
    .filter((x) => x.rx.kind === "stairmaster")
    .map((x) => ({ date: x.date, minutes: x.rx.minutes ?? 0 }));
  const extraCardioPct = storedLevel === -3 ? cardioMinutesPct(stairDays, cardio) : null;

  const result = decidePortion({
    checkinDate: date,
    startDate: start,
    level: storedLevel,
    prevDecision: (row?.decision ?? null) as Decision | null,
    weighIns,
    holidays,
    adherencePct: adherence,
    e1rmDropPct: e1rmDropPct(history, date),
    isDeloadWeek: isDeloadDate(date, start),
    extraCardioPct,
    fedOffsetLb: settings.fed_offset_lb,
  });

  const nextWeek = addDays(date, 1);
  await upsertEngineRow({
    weekStart: nextWeek,
    portionLevel: result.level,
    decision: result.decision,
    reasonText: result.reason,
    lossPct: result.lossPct,
    adherencePct: adherence,
  });
  return { ...result, nextWeek };
}
