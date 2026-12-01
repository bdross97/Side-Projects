import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { doneSlotsFrom } from "@/engine/adherence";
import type { FinishedSession, SessionPlan } from "@/engine/session-plan";
import type { PastSession } from "@/engine/progression";
import type { WeekSession } from "@/engine/queue";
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

export async function allWeighIns(): Promise<WeighIn[]> {
  const rows = await db().select().from(schema.weighIns).orderBy(asc(schema.weighIns.date));
  return rows.map((r) => ({ date: r.date, weightLb: r.weightLb }));
}

export async function upsertWeighIn(date: IsoDate, weightLb: number, note?: string | null) {
  await db()
    .insert(schema.weighIns)
    .values({ date, weightLb, note: note ?? null })
    .onConflictDoUpdate({ target: schema.weighIns.date, set: { weightLb } });
}

export async function upsertMeasurement(
  date: IsoDate,
  m: { waistIn?: number | null; chestIn?: number | null; armIn?: number | null; thighIn?: number | null },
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

export async function mealLogs(from: IsoDate, to: IsoDate) {
  return (await getDayLogs(from, to)).map((l) => ({
    date: l.date,
    dayType: l.dayType,
    doneSlots: doneSlotsFrom(l.mealsJson),
  }));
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

export async function weekSessions(date: IsoDate): Promise<(WeekSession & { id: number; startedAt: Date | null })[]> {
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

export async function updateSession(id: number, patch: Partial<Pick<SessionRow, "status" | "endedAt" | "notes">>) {
  await db().update(schema.sessions).set(patch).where(eq(schema.sessions.id, id));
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

/**
 * Finished sessions (done/partial) with plans, as the engine sees them.
 * Logged counts are per planned exercise; sets logged under a swap count
 * toward the exercise they replaced.
 */
export async function finishedHistory(before: IsoDate | null = null, sinceDays = 42): Promise<FinishedSession[]> {
  const until = before ?? "9999-12-31";
  const since = addDays(before ?? new Date().toISOString().slice(0, 10), -sinceDays);
  const rows = await db()
    .select()
    .from(schema.sessions)
    .where(
      and(
        inArray(schema.sessions.status, ["done", "partial"]),
        gte(schema.sessions.date, since),
        lte(schema.sessions.date, until),
      ),
    )
    .orderBy(asc(schema.sessions.date), asc(schema.sessions.id));
  const withPlan = rows.filter((r) => r.planJson);
  if (withPlan.length === 0) return [];
  const ids = withPlan.map((r) => r.id);
  const [counts, swaps] = await Promise.all([
    db()
      .select({
        sessionId: schema.setLogs.sessionId,
        exerciseKey: schema.setLogs.exerciseKey,
        n: sql<number>`count(*)::int`,
      })
      .from(schema.setLogs)
      .where(and(inArray(schema.setLogs.sessionId, ids), eq(schema.setLogs.isMakeup, false)))
      .groupBy(schema.setLogs.sessionId, schema.setLogs.exerciseKey),
    db().select().from(schema.exerciseSwaps).where(inArray(schema.exerciseSwaps.sessionId, ids)),
  ]);
  return withPlan.map((r) => {
    const back = new Map(swaps.filter((s) => s.sessionId === r.id).map((s) => [s.toKey, s.fromKey]));
    const logged: Record<string, number> = {};
    for (const c of counts.filter((c) => c.sessionId === r.id)) {
      const key = back.get(c.exerciseKey) ?? c.exerciseKey;
      logged[key] = (logged[key] ?? 0) + Number(c.n);
    }
    return { date: r.date, plan: r.planJson as SessionPlan, logged };
  });
}

/** Past sessions per exercise key (oldest first), from finished/partial or in-progress sessions. */
export async function exerciseHistory(keys: string[], excludeSessionId: number | null = null): Promise<Record<string, PastSession[]>> {
  const out: Record<string, PastSession[]> = Object.fromEntries(keys.map((k) => [k, []]));
  if (keys.length === 0) return out;
  const rows = await db()
    .select({
      sessionId: schema.setLogs.sessionId,
      exerciseKey: schema.setLogs.exerciseKey,
      setIndex: schema.setLogs.setIndex,
      weightLb: schema.setLogs.weightLb,
      reps: schema.setLogs.reps,
      rir: schema.setLogs.rir,
      isMakeup: schema.setLogs.isMakeup,
      date: schema.sessions.date,
    })
    .from(schema.setLogs)
    .innerJoin(schema.sessions, eq(schema.setLogs.sessionId, schema.sessions.id))
    .where(inArray(schema.setLogs.exerciseKey, keys))
    .orderBy(asc(schema.sessions.date), asc(schema.setLogs.sessionId), asc(schema.setLogs.setIndex));
  const bySession = new Map<string, PastSession>();
  for (const r of rows) {
    if (excludeSessionId != null && r.sessionId === excludeSessionId) continue;
    const id = `${r.exerciseKey}:${r.sessionId}`;
    let s = bySession.get(id);
    if (!s) {
      s = { date: r.date, sets: [] };
      bySession.set(id, s);
      out[r.exerciseKey].push(s);
    }
    if (!r.isMakeup) s.sets.push({ weightLb: r.weightLb, reps: r.reps, rir: r.rir });
  }
  return out;
}

// ---------- photos ----------

export async function photosFor(date?: IsoDate) {
  const q = db().select().from(schema.photos);
  return date
    ? q.where(eq(schema.photos.date, date)).orderBy(asc(schema.photos.angle))
    : q.orderBy(asc(schema.photos.date), asc(schema.photos.angle));
}
