"use client";

import { Scale } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Stepper } from "@/components/controls";
import { roundWeight } from "@/engine/baseline";
import { send } from "@/lib/offline";
import { COPY } from "@/lib/copy";

/** Big number, defaults to the last weigh-in, one tap to save. */
export function WeighIn({ date, current, last }: { date: string; current: number | null; last: number | null }) {
  const router = useRouter();
  const [value, setValue] = useState<number | null>(current ?? last);
  const [saved, setSaved] = useState<number | null>(current);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    if (value == null) return;
    const res = await send("/api/weigh", "POST", { date, weightLb: value });
    if (!res.ok) return setMsg(res.error ?? "Couldn't save.");
    setSaved(value);
    setMsg(res.queued ? "Saved offline. Syncs when you're back." : null);
    router.refresh();
  }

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
        onClick={save}
        disabled={value == null || value === saved}
        className="slam head mt-3 h-14 w-full border-2 border-blood bg-blood text-[22px] text-bone shadow-[4px_4px_0_#000] disabled:border-edge disabled:bg-slab-2 disabled:text-ash"
      >
        {saved != null && value === saved ? "Saved" : "Save"}
      </button>
      <p className="mt-2 text-sm text-ash">{msg ?? "Morning, fasted, after the bathroom."}</p>
    </section>
  );
}
