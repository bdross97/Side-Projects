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
  getDayLogs,
  getSettings,
  markSkipped,
  photosFor,
  allWeighIns,
  weekSessions,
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
  weighIn: number | null;
  lastWeighIn: { date: IsoDate; weightLb: number } | null;
  dayLog: DayLog | null;
  recovery: RecoveryFlag;
  queue: QueueResult | null;
  /** Session to preview (not started yet). */
  preview: SessionPlan | null;
  existing: { id: number; status: string; lateStart: boolean } | null;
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
    weighIn: null,
    lastWeighIn: null,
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
    const [engine, weights, logs, week, history, photos] = await Promise.all([
      engineRowFor(date),
      allWeighIns(),
      getDayLogs(addDays(date, -1), date),
      weekSessions(date),
      finishedHistory(addDays(date, -1)),
      photosFor(start),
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

    const before = weights.filter((w) => w.date < date);
    return {
      dbStatus: "ok",
      isRealToday,
      settings,
      level: levelFrom(settings, engine),
      weighIn: weights.find((w) => w.date === date)?.weightLb ?? null,
      lastWeighIn: before.at(-1) ?? null,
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
