"use client";

import { Activity, HeartPulse } from "lucide-react";
import { useState } from "react";
import { Chips, Stepper, Toggle } from "@/components/controls";
import { send } from "@/lib/offline";
import { formatTime } from "@/lib/time";

const nowMs = () => Date.now();

type CardioType = "stairmaster" | "incline_walk" | "outdoor_walk" | "other";
const TYPES: { value: CardioType; label: string }[] = [
  { value: "stairmaster", label: "Stairs" },
  { value: "incline_walk", label: "Incline" },
  { value: "outdoor_walk", label: "Outside" },
  { value: "other", label: "Other" },
];

/** One-tap cardio check with optional "did something else" and minutes. */
export function CardioCard({
  date,
  rec,
  initial,
}: {
  date: string;
  rec: { text: string; type: CardioType; minutes: number };
  initial: { type: CardioType; minutes: number | null; completed: boolean } | null;
}) {
  const [c, setC] = useState(initial ?? { type: rec.type, minutes: rec.minutes, completed: false });
  const [other, setOther] = useState(initial != null && initial.type !== rec.type);
  const [msg, setMsg] = useState<string | null>(null);

  async function save(next: typeof c) {
    setC(next);
    const res = await send("/api/cardio", "PUT", { date, ...next });
    setMsg(res.ok ? (res.queued ? "Saved offline." : null) : (res.error ?? "Couldn't save."));
  }

  return (
    <section className="slab p-4">
      <h2 className="head mb-2 flex items-center gap-2 text-[22px] text-bone">
        <Activity size={22} strokeWidth={2.5} aria-hidden /> Cardio
      </h2>
      <Toggle done={c.completed} onToggle={() => save({ ...c, completed: !c.completed })}>
        {rec.text}
      </Toggle>
      <div className="mt-3 space-y-3">
        <div>
          <p className="head mb-1 text-sm text-ash">Minutes</p>
          <Stepper label="Cardio minutes" value={c.minutes} onChange={(v) => save({ ...c, minutes: Math.round(v) })} step={5} min={0} max={180} />
        </div>
        {other ? (
          <div>
            <p className="head mb-1 text-sm text-ash">What you did</p>
            <Chips label="Cardio type" value={c.type} onChange={(v) => save({ ...c, type: v })} options={TYPES} />
          </div>
        ) : (
          <button type="button" onClick={() => setOther(true)} className="min-h-12 text-sm text-ash underline">
            Did something else
          </button>
        )}
      </div>
      {msg && <p className="mt-2 text-sm text-bone">{msg}</p>}
    </section>
  );
}

/** Sauna and cold plunge: checkboxes with optional minutes. Cold plunge waits 6 h after lifting. */
export function RecoveryChecks({
  date,
  title,
  steps,
  liftDay,
  workoutEndedAt,
  reduce,
  initial,
}: {
  date: string;
  title: string;
  steps: string[];
  liftDay: boolean;
  workoutEndedAt: number | null;
  reduce: boolean;
  initial: { saunaDone: boolean; saunaMin: number | null; plungeDone: boolean; plungeMin: number | null };
}) {
  const [s, setS] = useState(initial);
  const [now] = useState(nowMs);

  async function save(p: Partial<typeof s>) {
    const next = { ...s, ...p };
    setS(next);
    await send("/api/day", "PATCH", { date, ...p });
  }

  const sixAfter = workoutEndedAt != null ? workoutEndedAt + 6 * 3600_000 : null;
  const plungeNote = reduce
    ? "Reduced day: skip the plunge."
    : liftDay
      ? sixAfter == null
        ? "Not within 6 hours after lifting."
        : now < sixAfter
          ? `Not before ${formatTime(sixAfter)} (6 h after lifting).`
          : null
      : null;

  return (
    <section className="slab p-4">
      <h2 className="head mb-2 flex items-center gap-2 text-[22px] text-bone">
        <HeartPulse size={22} strokeWidth={2.5} aria-hidden /> {title}
      </h2>
      <ul className="mb-3 space-y-1 text-sm text-ash">
        {steps.map((x) => <li key={x}>{x}</li>)}
      </ul>
      <Toggle done={s.saunaDone} onToggle={() => save({ saunaDone: !s.saunaDone })}>
        Sauna
      </Toggle>
      {s.saunaDone && (
        <div className="mb-2 ml-11">
          <Stepper label="Sauna minutes" value={s.saunaMin} onChange={(v) => save({ saunaMin: Math.round(v) })} step={5} min={0} max={120} />
        </div>
      )}
      <Toggle done={s.plungeDone} onToggle={() => save({ plungeDone: !s.plungeDone })}>
        Cold plunge
      </Toggle>
      {plungeNote && !s.plungeDone && <p className="ml-11 text-sm text-ash">{plungeNote}</p>}
      {s.plungeDone && (
        <div className="ml-11">
          <Stepper label="Plunge minutes" value={s.plungeMin} onChange={(v) => save({ plungeMin: Math.round(v) })} step={1} min={0} max={30} />
        </div>
      )}
    </section>
  );
}
