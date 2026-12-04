"use client";

import { Scale } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Stepper } from "@/components/controls";
import { roundWeight } from "@/engine/baseline";
import { COPY } from "@/lib/copy";
import { send } from "@/lib/offline";
import { epochForPlanTime, formatTime, hhmmOf, localHour } from "@/lib/time";

const nowMs = () => Date.now();

interface Reading {
  weightLb: number;
  fasted: boolean;
  weighedAt: number | null;
}

/** Big number, defaults to the last weigh-in, one tap to save. Records the time and fed/fasted. */
export function WeighIn({
  date,
  readings,
  last,
  firstMealAt,
  firstMealName,
}: {
  date: string;
  readings: Reading[];
  last: number | null;
  firstMealAt: number | null;
  firstMealName: string | null;
}) {
  const router = useRouter();
  const existing = readings.find((r) => r.fasted) ?? readings[0] ?? null;
  const [value, setValue] = useState<number | null>(existing?.weightLb ?? last);
  const [saved, setSaved] = useState<Reading | null>(existing);
  const [msg, setMsg] = useState<string | null>(null);
  const [editTime, setEditTime] = useState(false);

  // Suggest "fed" if a meal was already logged, or it's past 11 a.m.
  const suggestion = useMemo(() => {
    if (firstMealAt != null && firstMealAt < nowMs()) return `You logged ${firstMealName ?? "a meal"} at ${formatTime(firstMealAt)}.`;
    if (localHour(new Date()) >= 11) return "It's after 11:00, so probably not fasted.";
    return null;
  }, [firstMealAt, firstMealName]);
  const [fed, setFed] = useState<boolean>(existing ? !existing.fasted : suggestion != null);

  async function save(opts: { weighedAt?: number; timeSource?: "tap" | "manual" } = {}) {
    if (value == null) return;
    const weighedAt = opts.weighedAt ?? nowMs();
    const res = await send("/api/weigh", "POST", {
      date,
      weightLb: value,
      fasted: !fed,
      weighedAt,
      timeSource: opts.timeSource ?? "tap",
      prevFasted: saved ? saved.fasted : undefined,
    });
    if (!res.ok) return setMsg(res.error ?? "Couldn't save.");
    setSaved({ weightLb: value, fasted: !fed, weighedAt });
    setMsg(res.queued ? "Saved offline. Syncs when you're back." : null);
    setEditTime(false);
    router.refresh();
  }

  const unchanged = saved != null && value === saved.weightLb && saved.fasted === !fed;

  return (
    <section className={`${saved == null ? "slab-blood" : "slab"} p-4`}>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="head flex items-center gap-2 text-[22px] text-bone">
          <Scale size={22} strokeWidth={2.5} className={saved == null ? "text-blood" : ""} aria-hidden />
          {COPY.weighIn}
        </h2>
        {saved != null && <span className="head border-2 border-acid bg-acid px-2 py-1 text-[13px] text-void">Done</span>}
      </header>
      <Stepper label="Weight in pounds" value={value} onChange={(v) => setValue(roundWeight(v))} step={0.2} decimals={1} min={100} max={400} size="lg" suffix="lb" />

      <button
        type="button"
        role="switch"
        aria-checked={fed}
        onClick={() => setFed(!fed)}
        className="mt-3 flex min-h-12 w-full items-center justify-between gap-3 text-left"
      >
        <span className="text-bone">Ate or drank before this?</span>
        <span className={`head flex h-9 w-20 items-center justify-center border-2 text-base ${fed ? "border-blood bg-blood text-bone" : "border-edge bg-slab-2 text-ash"}`}>
          {fed ? "Yes" : "No"}
        </span>
      </button>
      {fed && (
        <p className="text-sm text-ash">
          {suggestion && !saved ? `${suggestion} ` : ""}Fed readings count at half weight, adjusted down in the trend.
        </p>
      )}

      <button
        type="button"
        onClick={() => save()}
        disabled={value == null || unchanged}
        className="slam head mt-3 h-14 w-full border-2 border-blood bg-blood text-[22px] text-bone shadow-[4px_4px_0_#000] disabled:border-edge disabled:bg-slab-2 disabled:text-ash"
      >
        {unchanged ? "Saved" : "Save"}
      </button>

      {saved?.weighedAt != null && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm text-ash">
          <span className="num">
            {formatTime(saved.weighedAt)} · {saved.fasted ? "fasted" : "fed"}
          </span>
          {editTime ? (
            <input
              type="time"
              aria-label="Weigh-in time"
              defaultValue={hhmmOf(saved.weighedAt)}
              onBlur={(e) => e.target.value && save({ weighedAt: epochForPlanTime(date, e.target.value), timeSource: "manual" })}
              className="num h-12 border-2 border-edge bg-void px-2 text-bone"
            />
          ) : (
            <button type="button" onClick={() => setEditTime(true)} className="min-h-12 underline">
              edit time
            </button>
          )}
        </div>
      )}
      {readings.length > 1 && <p className="mt-1 text-xs text-ash">Fasted and fed readings today. The trend uses the fasted one.</p>}
      <p className="mt-2 text-sm text-ash">{msg ?? (saved ? "" : "Morning, fasted, after the bathroom.")}</p>
    </section>
  );
}
