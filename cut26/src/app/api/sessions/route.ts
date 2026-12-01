import { resolveSession } from "@/engine/queue";
import { recoveryFlag } from "@/engine/recovery";
import { buildSessionPlan } from "@/engine/session-plan";
import { addDays } from "@/lib/time";
import { BadRequest, body, date, route } from "@/server/api";
import { finishedHistory, getDayLogs, getSettings, insertSession, markSkipped, weekSessions } from "@/server/store";
import { isDeloadDate } from "@/server/today";

/** Start (or resume) the session the queue serves for a date. */
export const POST = route(async (req) => {
  const d = date((await body(req)).date);
  const settings = await getSettings();
  const start = settings.start_date;
  if (d < start) throw new BadRequest("The plan hasn't started yet");

  const week = await weekSessions(d);
  const q = resolveSession(d, start, week);
  if (q.toSkip.length) await markSkipped(d, q.toSkip);
  if (q.existingToday) {
    const row = week.find((s) => s.date === d && s.templateKey === q.existingToday!.templateKey && s.status !== "skipped");
    if (row) return { id: row.id };
  }
  if (!q.serve) throw new BadRequest("No session today. Rest day.");

  const [logs, history] = await Promise.all([getDayLogs(addDays(d, -1), d), finishedHistory(addDays(d, -1))]);
  const recovery = recoveryFlag(
    logs.find((l) => l.date === d) ?? null,
    logs.find((l) => l.date === addDays(d, -1)) ?? null,
  );
  const plan = buildSessionPlan(q.serve, { deload: isDeloadDate(d, start), reduce: recovery.reduce, history });
  return { id: await insertSession(d, q.serve, plan) };
});
