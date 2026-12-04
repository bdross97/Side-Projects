import "server-only";
import { hasDb } from "@/db";
import { clampLevel } from "@/engine/portions";
import { resolveSession, type QueueResult } from "@/engine/queue";
import { recoveryFlag, type RecoveryFlag } from "@/engine/recovery";
import { buildSessionPlan, type SessionPlan } from "@/engine/session-plan";
import { mergeSettings, settingDefaults, type Settings } from "@/lib/settings";
import { addDays, localHour, planDate, planWeek, type IsoDate } from "@/lib/time";
import { deloadWeeks } from "@/plan/schedule";
import type { PortionLevel } from "@/plan/types";
import {
  engineRowFor,
  finishedHistory,
  getCardio,
  getDayLogs,
  getMealLogs,
  getSettings,
  markSkipped,
  photosFor,
  allWeighIns,
  weekSessions,
  type CardioRow,
  type DayLog,
  type EngineRow,
} from "./store";

export interface LevelInfo {
  level: PortionLevel;
  source: "engine" | "override" | "default";
  reason: string | null;
  dietBreak: boolean;
  decision: EngineRow["decision"] | null;
}

export function levelFrom(settings: Settings, engine: EngineRow | null): LevelInfo {
  if (settings.portion_level_override != null) {
    return {
      level: clampLevel(settings.portion_level_override),
      source: "override",
      reason: "You set this level by hand in Settings.",
      dietBreak: false,
      decision: engine?.decision ?? null,
    };
  }
  if (engine) {
    const dietBreak = engine.decision === "diet_break";
    return {
      level: dietBreak ? 1 : clampLevel(engine.portionLevel),
      source: "engine",
      reason: engine.reasonText,
      dietBreak,
      decision: engine.decision,
    };
  }
  return { level: 0, source: "default", reason: null, dietBreak: false, decision: null };
}

export const isDeloadDate = (date: IsoDate, start: IsoDate) => deloadWeeks.includes(planWeek(date, start));

export interface TodayData {
  dbStatus: "ok" | "not_configured" | "error";
  dbError?: string;
  isRealToday: boolean;
  settings: Settings;
  level: LevelInfo;
  /** Today's readings: fasted and/or fed. */
  weighIns: { weightLb: number; fasted: boolean; weighedAt: number | null }[];
  lastWeighIn: { date: IsoDate; weightLb: number } | null;
  meals: { slot: string; optionKey: string | null; customText: string | null; proteinG: number; eatenAt: number; source: "tap" | "manual" }[];
  cardio: { type: CardioRow["type"]; minutes: number | null; completed: boolean } | null;
  /** Today's session times (for the day scheduler and the plunge rule). */
  workoutTimes: { startedAt: number | null; endedAt: number | null } | null;
  dayLog: DayLog | null;
  recovery: RecoveryFlag;
  queue: QueueResult | null;
  /** Session to preview (not started yet). */
  preview: SessionPlan | null;
  existing: { id: number; status: string; lateStart: boolean; startedAt: number | null; endedAt: number | null } | null;
  day1Photos: number;
  checkinDone: boolean;
}

function empty(status: TodayData["dbStatus"], dbError?: string): TodayData {
  return {
    dbStatus: status,
    dbError,
    isRealToday: false,
    settings: settingDefaults,
    level: { level: 0, source: "default", reason: null, dietBreak: false, decision: null },
    weighIns: [],
    lastWeighIn: null,
    meals: [],
    cardio: null,
    workoutTimes: null,
    dayLog: null,
    recovery: { reduce: false, reason: null, text: "" },
    queue: null,
    preview: null,
    existing: null,
    day1Photos: 0,
    checkinDone: false,
  };
}

export async function getTodayData(date: IsoDate, now = new Date()): Promise<TodayData> {
  if (!hasDb()) return { ...empty("not_configured"), settings: mergeSettings([]) };
  try {
    const isRealToday = date === planDate(now);
    const settings = await getSettings();
    const start = settings.start_date;
    const [engine, weights, logs, week, history, photos, meals, cardio] = await Promise.all([
      engineRowFor(date),
      allWeighIns(),
      getDayLogs(addDays(date, -1), date),
      weekSessions(date),
      finishedHistory(addDays(date, -1)),
      photosFor(start),
      getMealLogs(date, date),
      getCardio(date, date),
    ]);
    const dayLog = logs.find((l) => l.date === date) ?? null;
    const yLog = logs.find((l) => l.date === addDays(date, -1)) ?? null;
    const recovery = recoveryFlag(dayLog, yLog);

    let queue: QueueResult | null = null;
    let preview: SessionPlan | null = null;
    let existing: TodayData["existing"] = null;
    if (date >= start) {
      queue = resolveSession(date, start, week);
      if (isRealToday && queue.toSkip.length) await markSkipped(date, queue.toSkip);
      if (queue.existingToday) {
        const row = week.find((s) => s.date === date && s.templateKey === queue!.existingToday!.templateKey && s.status !== "skipped");
        if (row) {
          existing = {
            id: row.id,
            status: row.status,
            lateStart: row.startedAt ? localHour(row.startedAt) >= 21 : false,
            startedAt: row.startedAt?.getTime() ?? null,
            endedAt: row.endedAt?.getTime() ?? null,
          };
        }
      } else if (queue.serve) {
        preview = buildSessionPlan(queue.serve, {
          deload: isDeloadDate(date, start),
          reduce: recovery.reduce,
          history,
        });
      }
    }

    const before = weights.filter((w) => w.date < date && w.fasted);
    return {
      dbStatus: "ok",
      isRealToday,
      settings,
      level: levelFrom(settings, engine),
      weighIns: weights
        .filter((w) => w.date === date)
        .map((w) => ({ weightLb: w.weightLb, fasted: w.fasted, weighedAt: w.weighedAt?.getTime() ?? null })),
      lastWeighIn: before.at(-1) ? { date: before.at(-1)!.date, weightLb: before.at(-1)!.weightLb } : null,
      meals: meals.map((m) => ({
        slot: m.slot,
        optionKey: m.optionKey,
        customText: m.customText,
        proteinG: m.proteinG,
        eatenAt: m.eatenAt.getTime(),
        source: m.eatenAtSource,
      })),
      cardio: cardio[0] ? { type: cardio[0].type, minutes: cardio[0].minutes, completed: cardio[0].completed } : null,
      workoutTimes: existing ? { startedAt: existing.startedAt, endedAt: existing.endedAt } : null,
      dayLog,
      recovery,
      queue,
      preview,
      existing,
      day1Photos: photos.length,
      checkinDone: false,
    };
  } catch (err) {
    console.error("getTodayData failed", err);
    return empty("error", err instanceof Error ? err.message : String(err));
  }
}
