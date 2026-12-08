"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Stepper } from "@/components/controls";
import { send } from "@/lib/offline";
import { formatShort } from "@/lib/time";

interface Existing {
  waistIn: number | null;
  chestIn: number | null;
  armIn: number | null;
  thighIn: number | null;
  fasted: boolean;
}

const input = "num h-14 w-full border-2 border-edge bg-void px-3 text-xl text-bone outline-none focus:border-bone";

export function TapeClient({
  date,
  today,
  existing,
  last,
  startWaist,
  suggestFed,
}: {
  date: string;
  today: string;
  existing: Existing | null;
  last: { date: string; waistIn: number } | null;
  startWaist: number | null;
  suggestFed: boolean;
}) {
  const router = useRouter();
  const [waist, setWaist] = useState<number | null>(existing?.waistIn ?? last?.waistIn ?? startWaist);
  const [chest, setChest] = useState<number | null>(existing?.chestIn ?? null);
  const [arm, setArm] = useState<number | null>(existing?.armIn ?? null);
  const [thigh, setThigh] = useState<number | null>(existing?.thighIn ?? null);
  const [more, setMore] = useState(Boolean(existing?.chestIn || existing?.armIn || existing?.thighIn));
  const [fed, setFed] = useState(existing ? !existing.fasted : suggestFed);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMsg(null);
    const payload = {
      date,
      waistIn: waist,
      ...(more ? { chestIn: chest, armIn: arm, thighIn: thigh } : {}),
      fasted: !fed,
    };
    const res = await send("/api/measurements", "POST", payload, { queue: false });
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: res.error ?? "Couldn't save." });
    setMsg({ ok: true, text: "Saved. It shows on the Progress waist chart." });
    router.refresh();
  }

  return (
    <>
      <section className="slab space-y-4 p-4">
        <div>
          <p className="head mb-1 text-base text-ash">Date</p>
          <input
            type="date"
            className={input}
            value={date}
            max={today}
            onChange={(e) => e.target.value && router.replace(`/tape?date=${e.target.value}`)}
          />
          {existing && <p className="mt-1 text-xs text-ash">Already logged for this day. Saving replaces it.</p>}
        </div>

        <div>
          <p className="head mb-1 text-base text-ash">Waist at belly button (in)</p>
          <Stepper label="Waist" value={waist} onChange={setWaist} step={0.25} decimals={2} min={25} max={60} size="lg" />
          {last && last.date !== date && (
            <p className="mt-1 text-xs text-ash">
              Last: <span className="num text-bone">{last.waistIn}</span> on {formatShort(last.date)}
            </p>
          )}
        </div>

        {more ? (
          <div className="space-y-3">
            <div>
              <p className="head mb-1 text-base text-ash">Chest (optional)</p>
              <Stepper label="Chest" value={chest} onChange={setChest} step={0.25} decimals={2} min={25} max={70} />
            </div>
            <div>
              <p className="head mb-1 text-base text-ash">Arm (optional)</p>
              <Stepper label="Arm" value={arm} onChange={setArm} step={0.25} decimals={2} min={8} max={30} />
            </div>
            <div>
              <p className="head mb-1 text-base text-ash">Thigh (optional)</p>
              <Stepper label="Thigh" value={thigh} onChange={setThigh} step={0.25} decimals={2} min={12} max={40} />
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setMore(true)} className="min-h-12 text-sm text-ash underline">
            Add chest, arm, thigh
          </button>
        )}

        <button type="button" role="switch" aria-checked={fed} onClick={() => setFed(!fed)} className="flex min-h-12 w-full items-center justify-between gap-3 text-left">
          <span className="text-bone">Ate or drank before this?</span>
          <span className={`head flex h-9 w-20 items-center justify-center border-2 text-base ${fed ? "border-blood bg-blood text-bone" : "border-edge bg-slab-2 text-ash"}`}>{fed ? "Yes" : "No"}</span>
        </button>
        {fed && <p className="text-sm text-ash">Fed tape shows as a hollow dot and doesn&apos;t count toward milestones when a fasted one is within 3 days.</p>}

        {msg && (
          <p role={msg.ok ? "status" : "alert"} className="border-l-4 border-blood pl-3 text-bone">
            {msg.text}
          </p>
        )}

        <button type="button" disabled={busy || waist == null} onClick={save} className="slam head h-16 w-full border-2 border-blood bg-blood text-[24px] text-bone shadow-[4px_4px_0_#000] disabled:opacity-50">
          {busy ? "Saving..." : "Save"}
        </button>
      </section>

      <Link href="/progress" className="slam head flex h-14 items-center justify-center border-2 border-edge bg-slab-2 text-xl text-bone">
        Back to progress
      </Link>
    </>
  );
}
