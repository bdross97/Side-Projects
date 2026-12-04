import { notFound } from "next/navigation";
import { bestE1rm, type PastSession } from "@/engine/progression";
import type { SessionPlan } from "@/engine/session-plan";
import { exercises } from "@/plan/workouts";
import { exerciseHistory, getMealLogs, getSession, sessionSets, sessionSwaps } from "@/server/store";
import { WorkoutClient, type WorkoutInit } from "./WorkoutClient";

export const metadata = { title: "Workout | Iron Penance" };

export default async function WorkoutPage({ params }: PageProps<"/workout/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const session = await getSession(id);
  if (!session?.planJson) notFound();
  const plan = session.planJson as SessionPlan;

  const keys = new Set<string>();
  for (const e of plan.exercises) {
    keys.add(e.exerciseKey);
    for (const s of exercises[e.exerciseKey]?.swaps ?? []) keys.add(s.key);
  }
  const [sets, swaps, hist, meals] = await Promise.all([
    sessionSets(id),
    sessionSwaps(id),
    exerciseHistory([...keys], id),
    getMealLogs(session.date, session.date),
  ]);
  const started = session.startedAt?.getTime() ?? null;
  const lastMealBefore =
    started == null ? null : (meals.filter((m) => m.slot !== "morning" && m.eatenAt.getTime() <= started).at(-1)?.eatenAt.getTime() ?? null);

  const history: Record<string, PastSession[]> = {};
  const best: Record<string, number> = {};
  for (const [k, h] of Object.entries(hist)) {
    best[k] = bestE1rm(h);
    history[k] = h.slice(-3);
  }

  const init: WorkoutInit = {
    id,
    date: session.date,
    status: session.status,
    state: session.exerciseState ?? {},
    startedAt: started,
    endedAt: session.endedAt?.getTime() ?? null,
    lastMealBefore,
    plan,
    history,
    best,
    logged: sets.map((s) => ({
      clientId: s.clientId ?? `srv-${s.id}`,
      exerciseKey: s.exerciseKey,
      setIndex: s.setIndex,
      weightLb: s.weightLb,
      reps: s.reps,
      rir: s.rir,
      isMakeup: s.isMakeup,
    })),
    swaps: swaps.map((s) => ({ fromKey: s.fromKey, toKey: s.toKey, sameMovement: s.sameMovement })),
  };
  return <WorkoutClient init={init} />;
}

// Live data on every request.
export const dynamic = "force-dynamic";
