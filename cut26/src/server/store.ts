import "server-only";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionPlan } from "@/engine/session-plan";
import type { WeekSession } from "@/engine/queue";
import { nextPancakeStock } from "@/engine/pancakes";
import type { WeighIn } from "@/engine/trend";
import { mergeSettings, settingDefaults, type SettingKey, type Settings } from "@/lib/settings";
import { addDays, mondayOf, type IsoDate } from "@/lib/time";
import type { SessionKey } from "@/plan/types";

// ---------- settings ----------

export async function getSettings(): Promise<Settings> {
  return mergeSettings(await db().select().from(schema.settings));
}

export async function setSettings(patch: Partial<Settings>): Promise<void> {
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in settingDefaults)) continue;
    if (value == null) {
      await db().delete(schema.settings).where(eq(schema.settings.key, key));
    } else {
      await db()
        .insert(schema.settings)
        .values({ key: key as SettingKey, value })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
    }
  }
}

// ---------- weigh-ins / measurements ----------

export type WeighInRow = WeighIn & { fasted: boolean; weighedAt: Date | null; timeSource: "tap" | "manual" };

export async function allWeighIns(): Promise<WeighInRow[]> {
  const rows = await db().select().from(schema.weighIns).orderBy(asc(schema.weighIns.date), asc(schema.weighIns.weighedAt));
  return rows.map((r) => ({ date: r.date, weightLb: r.weightLb, fasted: r.fasted, weighedAt: r.weighedAt, timeSource: r.timeSource }));
}

export async function upsertWeighIn(
  date: IsoDate,
  weightLb: number,
  opts: { fasted?: boolean; weighedAt?: Date; timeSource?: "tap" | "manual"; note?: string | null; prevFasted?: boolean } = {},
) {
  const fasted = opts.fasted ?? true;
  // Flipping fasted on an existing reading moves it, it doesn't duplicate it.
  if (opts.prevFasted != null && opts.prevFasted !== fasted) {
    await db().delete(schema.weighIns).where(and(eq(schema.weighIns.date, date), eq(schema.weighIns.fasted, opts.prevFasted)));
  }
  const set = { weightLb, weighedAt: opts.weighedAt ?? new Date(), timeSource: opts.timeSource ?? "tap" };
  await db()
    .insert(schema.weighIns)
    .values({ date, fasted, note: opts.note ?? null, ...set })
    .onConflictDoUpdate({ target: [schema.weighIns.date, schema.weighIns.fasted], set });
}

export async function upsertMeasurement(
  date: IsoDate,
  m: {
    waistIn?: number | null;
    chestIn?: number | null;
    armIn?: number | null;
    thighIn?: number | null;
    measuredAt?: Date;
    fasted?: boolean;
  },
) {
  const set = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined));
  await db()
    .insert(schema.measurements)
    .values({ date, ...set })
    .onConflictDoUpdate({ target: schema.measurements.date, set });
}

export async function allMeasurements() {
  return db().select().from(schema.measurements).orderBy(asc(schema.measurements.date));
}

// ---------- day logs ----------

export type DayLog = typeof schema.dayLogs.$inferSelect;
export type DayPatch = Partial<Omit<DayLog, "date" | "updatedAt">>;

export async function getDayLogs(from: IsoDate, to: IsoDate): Promise<DayLog[]> {
  return db()
    .select()
    .from(schema.dayLogs)
    .where(and(gte(schema.dayLogs.date, from), lte(schema.dayLogs.date, to)))
    .orderBy(asc(schema.dayLogs.date));
}

export async function upsertDay(date: IsoDate, patch: DayPatch) {
  const set = { ...patch, updatedAt: new Date() };
  await db()
    .insert(schema.dayLogs)
    .values({ date, ...patch })
    .onConflictDoUpdate({ target: schema.dayLogs.date, set });
}

export async function holidayDates(): Promise<IsoDate[]> {
  const rows = await db()
    .select({ date: schema.dayLogs.date })
    .from(schema.dayLogs)
    .where(eq(schema.dayLogs.dayType, "holiday"));
  return rows.map((r) => r.date);
}


// ---------- meals ----------

export type MealLogRow = typeof schema.mealLogs.$inferSelect;

export async function getMealLogs(from: IsoDate, to: IsoDate): Promise<MealLogRow[]> {
  return db()
    .select()
    .from(schema.mealLogs)
    .where(and(gte(schema.mealLogs.date, from), lte(schema.mealLogs.date, to)))
    .orderBy(asc(schema.mealLogs.eatenAt));
}

export async function getMeal(date: IsoDate, slot: string) {
  const rows = await db()
    .select()
    .from(schema.mealLogs)
    .where(and(eq(schema.mealLogs.date, date), eq(schema.mealLogs.slot, slot)))
    .limit(1);
  return rows[0] ?? null;
}

/** Applies a meal slot change to the pancake stock. Returns the new count. */
export async function adjustPancakeStock(
  prev: { slot: string; optionKey: string | null } | null,
  next: { slot: string; optionKey: string | null } | null,
): Promise<number> {
  const { pancake_stock } = await getSettings();
  const stock = nextPancakeStock(pancake_stock, prev, next);
  if (stock !== pancake_stock) await setSettings({ pancake_stock: stock });
  return stock;
}

export async function upsertMeal(
  date: IsoDate,
  slot: string,
  m: { optionKey: string | null; customText: string | null; proteinG: number; eatenAt: Date; eatenAtSource: "tap" | "manual" },
) {
  await db()
    .insert(schema.mealLogs)
    .values({ date, slot, ...m })
    .onConflictDoUpdate({ target: [schema.mealLogs.date, schema.mealLogs.slot], set: { ...m, loggedAt: new Date() } });
}

export async function setMealTime(date: IsoDate, slot: string, eatenAt: Date) {
  await db()
    .update(schema.mealLogs)
    .set({ eatenAt, eatenAtSource: "manual" })
    .where(and(eq(schema.mealLogs.date, date), eq(schema.mealLogs.slot, slot)));
}

export async function deleteMeal(date: IsoDate, slot: string) {
  await db().delete(schema.mealLogs).where(and(eq(schema.mealLogs.date, date), eq(schema.mealLogs.slot, slot)));
}

/** Meal slots checked off per day, for adherence and the heatmap. */
export async function mealLogs(from: IsoDate, to: IsoDate) {
  const [rows, days] = await Promise.all([getMealLogs(from, to), getDayLogs(from, to)]);
  const type = new Map(days.map((d) => [d.date, d.dayType]));
  const by = new Map<IsoDate, string[]>();
  for (const r of rows) by.set(r.date, [...(by.get(r.date) ?? []), r.slot]);
  const dates = new Set([...by.keys(), ...type.keys()]);
  return [...dates].map((date) => ({ date, dayType: type.get(date) ?? "normal", doneSlots: by.get(date) ?? [] }));
}

// ---------- cardio ----------

export type CardioRow = typeof schema.cardioLogs.$inferSelect;

export async function getCardio(from: IsoDate, to: IsoDate): Promise<CardioRow[]> {
  return db()
    .select()
    .from(schema.cardioLogs)
    .where(and(gte(schema.cardioLogs.date, from), lte(schema.cardioLogs.date, to)))
    .orderBy(asc(schema.cardioLogs.date));
}

export async function upsertCardio(date: IsoDate, c: { type: CardioRow["type"]; minutes: number | null; completed: boolean }) {
  await db()
    .insert(schema.cardioLogs)
    .values({ date, ...c })
    .onConflictDoUpdate({ target: schema.cardioLogs.date, set: { ...c, loggedAt: new Date() } });
}

// ---------- engine state ----------

export type EngineRow = typeof schema.engineState.$inferSelect;

export async function engineRowFor(date: IsoDate): Promise<EngineRow | null> {
  const rows = await db()
    .select()
    .from(schema.engineState)
    .where(lte(schema.engineState.weekStart, mondayOf(date)))
    .orderBy(desc(schema.engineState.weekStart))
    .limit(1);
  return rows[0] ?? null;
}

export async function upsertEngineRow(row: typeof schema.engineState.$inferInsert) {
  const rest = { ...row } as Partial<typeof row>;
  delete rest.weekStart;
  await db()
    .insert(schema.engineState)
    .values(row)
    .onConflictDoUpdate({ target: schema.engineState.weekStart, set: { ...rest, createdAt: new Date() } });
}

export async function engineHistory(): Promise<EngineRow[]> {
  return db().select().from(schema.engineState).orderBy(asc(schema.engineState.weekStart));
}

// ---------- sessions ----------

export type SessionRow = typeof schema.sessions.$inferSelect;

export async function weekSessions(
  date: IsoDate,
): Promise<(WeekSession & { id: number; startedAt: Date | null; endedAt: Date | null })[]> {
  const mon = mondayOf(date);
  const rows = await db()
    .select()
    .from(schema.sessions)
    .where(and(gte(schema.sessions.date, mon), lte(schema.sessions.date, addDays(mon, 6))))
    .orderBy(asc(schema.sessions.date), asc(schema.sessions.id));
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    templateKey: r.templateKey as SessionKey,
    status: r.status,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
  }));
}

/** Record queue overflow as skipped (idempotent). */
export async function markSkipped(date: IsoDate, keys: SessionKey[]) {
  if (keys.length === 0) return;
  const existing = await weekSessions(date);
  const have = new Set(existing.filter((s) => s.status === "skipped").map((s) => s.templateKey));
  const rows = keys.filter((k) => !have.has(k)).map((k) => ({ date, templateKey: k, status: "skipped" as const }));
  if (rows.length) await db().insert(schema.sessions).values(rows);
}

export async function getSession(id: number): Promise<SessionRow | null> {
  const rows = await db().select().from(schema.sessions).where(eq(schema.sessions.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function insertSession(date: IsoDate, templateKey: SessionKey, plan: SessionPlan): Promise<number> {
  const rows = await db()
    .insert(schema.sessions)
    .values({ date, templateKey, status: "planned", startedAt: new Date(), planJson: plan })
    .returning({ id: schema.sessions.id });
  return rows[0].id;
}

export async function updateSession(
  id: number,
  patch: Partial<Pick<SessionRow, "status" | "endedAt" | "notes" | "finishedReason" | "exerciseState">>,
) {
  await db().update(schema.sessions).set({ ...patch, updatedAt: new Date() }).where(eq(schema.sessions.id, id));
}

/** Audit trail: every change to a session after it starts. Also bumps updated_at. */
export async function logEdit(sessionId: number, change: Record<string, unknown>) {
  await db().insert(schema.sessionEdits).values({ sessionId, changeJson: change });
  await db().update(schema.sessions).set({ updatedAt: new Date() }).where(eq(schema.sessions.id, sessionId));
}

export type SetRow = typeof schema.setLogs.$inferSelect;

export async function sessionSets(sessionId: number): Promise<SetRow[]> {
  return db()
    .select()
    .from(schema.setLogs)
    .where(eq(schema.setLogs.sessionId, sessionId))
    .orderBy(asc(schema.setLogs.exerciseKey), asc(schema.setLogs.setIndex));
}

export async function sessionSwaps(sessionId: number) {
  return db().select().from(schema.exerciseSwaps).where(eq(schema.exerciseSwaps.sessionId, sessionId));
}

export async function upsertSet(row: typeof schema.setLogs.$inferInsert & { clientId: string }) {
  const { clientId, ...rest } = row;
  await db()
    .insert(schema.setLogs)
    .values(row)
    .onConflictDoUpdate({ target: schema.setLogs.clientId, set: { ...rest, loggedAt: new Date() } });
  void clientId;
}

export async function deleteSet(clientId: string) {
  await db().delete(schema.setLogs).where(eq(schema.setLogs.clientId, clientId));
}

export async function setSwap(sessionId: number, fromKey: string, toKey: string, sameMovement: boolean) {
  if (fromKey === toKey) {
    await db()
      .delete(schema.exerciseSwaps)
      .where(and(eq(schema.exerciseSwaps.sessionId, sessionId), eq(schema.exerciseSwaps.fromKey, fromKey)));
    return;
  }
  await db()
    .insert(schema.exerciseSwaps)
    .values({ sessionId, fromKey, toKey, sameMovement })
    .onConflictDoUpdate({
      target: [schema.exerciseSwaps.sessionId, schema.exerciseSwaps.fromKey],
      set: { toKey, sameMovement },
    });
}

export { exerciseHistory, finishedHistory } from "@/db/queries";

// ---------- photos ----------

export async function photosFor(date?: IsoDate) {
  const q = db().select().from(schema.photos);
  return date
    ? q.where(eq(schema.photos.date, date)).orderBy(asc(schema.photos.angle))
    : q.orderBy(asc(schema.photos.date), asc(schema.photos.angle));
}
