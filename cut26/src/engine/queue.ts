// 6b. Sessions are a weekly queue, not fixed to dates.

import { missedSessionPriority, sessionQueue, weeklySchedule } from "@/plan/schedule";
import type { SessionKey } from "@/plan/types";
import { addDays, mondayOf, weekdayOf, type IsoDate } from "@/lib/time";

export interface WeekSession {
  date: IsoDate;
  templateKey: SessionKey;
  status: "planned" | "done" | "skipped" | "partial";
}

export interface QueueResult {
  /** Session to serve today, or null on a rest day / nothing left. */
  serve: SessionKey | null;
  /** Session already started or finished today, if any. */
  existingToday: WeekSession | null;
  /** Sessions that can't fit in the days left this week. Mark these skipped. */
  toSkip: SessionKey[];
  /** A training day earlier this week went unused. */
  missedEarlier: boolean;
  /** True when lower-after-lower was avoided by serving an upper first. */
  reordered: boolean;
  /** Training days left this week, including today. */
  daysLeft: number;
}

export const isLower = (k: SessionKey) => k === "lower_a" || k === "lower_b";

export function trainingDays(date: IsoDate, startDate: IsoDate): IsoDate[] {
  const monday = mondayOf(date);
  const out: IsoDate[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(monday, i);
    if (d >= startDate && weeklySchedule[weekdayOf(d)].kind === "lift") out.push(d);
  }
  return out;
}

export function resolveSession(date: IsoDate, startDate: IsoDate, sessions: WeekSession[]): QueueResult {
  const monday = mondayOf(date);
  const week = sessions.filter((s) => s.date >= monday && s.date <= addDays(monday, 6));
  const days = trainingDays(date, startDate);
  const todayIsTraining = days.includes(date);

  const existingToday =
    week.find((s) => s.date === date && s.status !== "skipped") ?? null;

  const finished = new Set(week.filter((s) => s.status === "done" || s.status === "partial").map((s) => s.templateKey));
  const skipped = new Set(week.filter((s) => s.status === "skipped").map((s) => s.templateKey));
  // A session started today counts as taken, so it isn't served twice.
  if (existingToday) finished.add(existingToday.templateKey);

  const usedDays = new Set(week.filter((s) => s.status !== "skipped").map((s) => s.date));
  const missedEarlier = days.some((d) => d < date && !usedDays.has(d));

  let unfinished = sessionQueue.filter((k) => !finished.has(k) && !skipped.has(k));
  const daysLeft = days.filter((d) => d > date || (d === date && !existingToday)).length;

  let toSkip: SessionKey[] = [];
  if (unfinished.length > daysLeft) {
    const keep = new Set(missedSessionPriority.filter((k) => unfinished.includes(k)).slice(0, daysLeft));
    toSkip = unfinished.filter((k) => !keep.has(k));
    unfinished = unfinished.filter((k) => keep.has(k));
  }

  if (existingToday) {
    return { serve: existingToday.templateKey, existingToday, toSkip, missedEarlier, reordered: false, daysLeft };
  }
  if (!todayIsTraining || unfinished.length === 0) {
    return { serve: null, existingToday: null, toSkip, missedEarlier, reordered: false, daysLeft };
  }

  let serve = unfinished[0];
  let reordered = false;
  const yesterday = week.find(
    (s) => s.date === addDays(date, -1) && (s.status === "done" || s.status === "partial"),
  );
  if (yesterday && isLower(yesterday.templateKey) && isLower(serve)) {
    const upper = unfinished.find((k) => !isLower(k));
    if (upper) {
      serve = upper;
      reordered = true;
    }
  }
  return { serve, existingToday: null, toSkip, missedEarlier, reordered, daysLeft };
}
