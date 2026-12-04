import type { ExerciseOutcome } from "@/engine/session-plan";
import { BadRequest, body, route } from "@/server/api";
import { getSession, logEdit, updateSession } from "@/server/store";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Every session stays editable.
 * { status: "done" | "partial", finishedReason? }  finish (sets ended_at)
 * { reopen: true }                                 back into workout mode (keeps started_at)
 * { exerciseState: { [key]: "done" | "skipped" | null } }  mark or un-skip exercises
 */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const id = Number((await params).id);
  const session = Number.isInteger(id) ? await getSession(id) : null;
  if (!session) throw new BadRequest("No such session");
  const b = await body(req);

  if (b.reopen === true) {
    await updateSession(id, { status: "planned", endedAt: null, finishedReason: null });
    await logEdit(id, { action: "reopen", from: session.status });
    return { ok: true };
  }

  if (b.exerciseState !== undefined) {
    if (!b.exerciseState || typeof b.exerciseState !== "object") throw new BadRequest("exerciseState must be an object");
    const next: Record<string, ExerciseOutcome> = { ...(session.exerciseState ?? {}) };
    for (const [k, v] of Object.entries(b.exerciseState as Record<string, unknown>)) {
      if (v === null) delete next[k];
      else if (v === "done" || v === "skipped") next[k] = v;
      else throw new BadRequest("exercise state must be done, skipped, or null");
    }
    await updateSession(id, { exerciseState: next });
    await logEdit(id, { action: "exercise_state", change: b.exerciseState });
  }

  if (b.status !== undefined) {
    if (b.status !== "done" && b.status !== "partial") throw new BadRequest("status must be done or partial");
    const reason = b.finishedReason === "finished_early" ? "finished_early" : "finished";
    await updateSession(id, {
      status: b.status,
      endedAt: new Date(),
      finishedReason: reason,
      notes: typeof b.notes === "string" ? b.notes.slice(0, 2000) : undefined,
    });
    await logEdit(id, { action: "finish", status: b.status, reason });
  }
  return { ok: true };
});
