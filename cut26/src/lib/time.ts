// Plan dates are ISO "YYYY-MM-DD" strings in America/Denver, with the day
// rolling over at 4:00 a.m. local. Date math on ISO strings is done in UTC so
// DST never shifts a day.

import { baseline } from "@/plan/baseline";
import type { Weekday } from "@/plan/types";

export type IsoDate = string;

const WEEKDAYS: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export function localParts(now: Date, timeZone = baseline.timezone): LocalParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
  };
}

function toIso(y: number, m: number, d: number): IsoDate {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function isoToUtc(date: IsoDate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isIsoDate(s: string | undefined | null): s is IsoDate {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = isoToUtc(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = isoToUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((isoToUtc(to).getTime() - isoToUtc(from).getTime()) / 86_400_000);
}

export function weekdayOf(date: IsoDate): Weekday {
  return WEEKDAYS[isoToUtc(date).getUTCDay()];
}

/** Plan day for a moment in time. 2 a.m. Saturday is still Friday. */
export function planDate(
  now: Date,
  rolloverHour = baseline.dayRolloverHour,
  timeZone = baseline.timezone,
): IsoDate {
  const p = localParts(now, timeZone);
  const iso = toIso(p.year, p.month, p.day);
  return p.hour < rolloverHour ? addDays(iso, -1) : iso;
}

/** Monday of the week containing `date`. Plan weeks run Mon to Sun. */
export function mondayOf(date: IsoDate): IsoDate {
  const dow = isoToUtc(date).getUTCDay(); // 0 = Sun
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

/**
 * Plan week number. Week 1 is the Mon-to-Sun week containing the start date,
 * so with a Tue Dec 1 start, Week 1 ends Sun Dec 6 and Week 13 ends Sun Feb 28.
 * Returns 0 before the start date.
 */
export function planWeek(date: IsoDate, startDate: IsoDate = baseline.startDate): number {
  if (date < startDate) return 0;
  return Math.floor(daysBetween(mondayOf(startDate), date) / 7) + 1;
}

/** "Tue, Dec 1" */
export function formatShort(date: IsoDate): string {
  return isoToUtc(date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "15:00" -> "3:00 p.m." */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "p.m." : "a.m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Sunday that ends plan week `week` for a given start date. */
export function sundayOfWeek(week: number, startDate: IsoDate = baseline.startDate): IsoDate {
  return addDays(mondayOf(startDate), (week - 1) * 7 + 6);
}

/** Last day of Phase 1: the Sunday ending Week 13. */
export function phase1End(startDate: IsoDate = baseline.startDate): IsoDate {
  return sundayOfWeek(baseline.phase1Weeks, startDate);
}

/** Every date from `from` to `to`, inclusive. */
export function dateRange(from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Local hour (0 to 23) in the plan timezone. */
export function localHour(now: Date): number {
  return localParts(now).hour;
}

/** Epoch ms for a Denver wall-clock time on a calendar date ("15:00" on 2026-12-03). DST-safe. */
export function zonedEpoch(date: IsoDate, hhmm: string, timeZone = baseline.timezone): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wall;
  for (let i = 0; i < 3; i++) {
    const p = localParts(new Date(guess), timeZone);
    const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += wall - seen;
  }
  return guess;
}

/** Start (4:00 a.m.) and end (next day 4:00 a.m.) of a plan day, epoch ms. */
export function planDayBounds(date: IsoDate): [number, number] {
  const h = String(baseline.dayRolloverHour).padStart(2, "0") + ":00";
  return [zonedEpoch(date, h), zonedEpoch(addDays(date, 1), h)];
}

/** Bedtime instant for a plan day. Times before the rollover hour belong to the next calendar day. */
export function bedtimeEpoch(date: IsoDate, hhmm: string): number {
  const h = Number(hhmm.split(":")[0]);
  return zonedEpoch(h < baseline.dayRolloverHour ? addDays(date, 1) : date, hhmm);
}

/** "3:05 p.m." for an instant, in Denver time. */
export function formatTime(epochMs: number, timeZone = baseline.timezone): string {
  const p = localParts(new Date(epochMs), timeZone);
  return formatClock(`${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`);
}

/** "15:05" for an instant, in Denver time (for <input type="time">). */
export function hhmmOf(epochMs: number, timeZone = baseline.timezone): string {
  const p = localParts(new Date(epochMs), timeZone);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/** Instant for a time picked on a plan day. Times before 4 a.m. are the early hours after midnight. */
export function epochForPlanTime(date: IsoDate, hhmm: string): number {
  return bedtimeEpoch(date, hhmm);
}
