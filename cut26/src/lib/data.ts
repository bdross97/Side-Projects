import "server-only";
import { desc, eq, lte } from "drizzle-orm";
import { db, hasDb, schema } from "@/db";
import { clampLevel } from "@/engine/portions";
import type { PortionLevel } from "@/plan/types";
import { mergeSettings, settingDefaults, type Settings } from "./settings";
import { mondayOf, type IsoDate } from "./time";

export interface TodayData {
  dbStatus: "ok" | "not_configured" | "error";
  dbError?: string;
  settings: Settings;
  level: PortionLevel;
  levelSource: "engine" | "override" | "default";
  levelReason: string | null;
  weighIn: { weightLb: number } | null;
  lastWeighIn: { date: IsoDate; weightLb: number } | null;
  dayLog: typeof schema.dayLogs.$inferSelect | null;
}

const fallback = (status: TodayData["dbStatus"], dbError?: string): TodayData => ({
  dbStatus: status,
  dbError,
  settings: settingDefaults,
  level: 0,
  levelSource: "default",
  levelReason: null,
  weighIn: null,
  lastWeighIn: null,
  dayLog: null,
});

export async function getTodayData(date: IsoDate): Promise<TodayData> {
  if (!hasDb()) return fallback("not_configured");
  try {
    const d = db();
    const [settingRows, engineRows, weighRows, lastWeighRows, dayRows] = await Promise.all([
      d.select().from(schema.settings),
      d
        .select()
        .from(schema.engineState)
        .where(lte(schema.engineState.weekStart, mondayOf(date)))
        .orderBy(desc(schema.engineState.weekStart))
        .limit(1),
      d.select().from(schema.weighIns).where(eq(schema.weighIns.date, date)).limit(1),
      d
        .select()
        .from(schema.weighIns)
        .where(lte(schema.weighIns.date, date))
        .orderBy(desc(schema.weighIns.date))
        .limit(1),
      d.select().from(schema.dayLogs).where(eq(schema.dayLogs.date, date)).limit(1),
    ]);

    const settings = mergeSettings(settingRows);
    const engine = engineRows[0];
    let level: PortionLevel = 0;
    let levelSource: TodayData["levelSource"] = "default";
    let levelReason: string | null = null;
    if (settings.portion_level_override != null) {
      level = clampLevel(settings.portion_level_override);
      levelSource = "override";
      levelReason = "You set this level by hand in Settings.";
    } else if (engine) {
      level = clampLevel(engine.portionLevel);
      levelSource = "engine";
      levelReason = engine.reasonText;
    }

    return {
      dbStatus: "ok",
      settings,
      level,
      levelSource,
      levelReason,
      weighIn: weighRows[0] ? { weightLb: weighRows[0].weightLb } : null,
      lastWeighIn: lastWeighRows[0]
        ? { date: lastWeighRows[0].date, weightLb: lastWeighRows[0].weightLb }
        : null,
      dayLog: dayRows[0] ?? null,
    };
  } catch (err) {
    console.error("getTodayData failed", err);
    return fallback("error", err instanceof Error ? err.message : String(err));
  }
}
