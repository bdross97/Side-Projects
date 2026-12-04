// History queries shared by the app and admin scripts (no "server-only" here,
// so scripts run under plain Node can use them).

import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { PastSession } from "@/engine/progression";
import type { FinishedSession, SessionPlan } from "@/engine/session-plan";
import { addDays, type IsoDate } from "@/lib/time";
import { db, schema } from "./index";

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
    return { date: r.date, plan: r.planJson as SessionPlan, logged, state: r.exerciseState ?? {} };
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

