"use client";

import { Lightbulb } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Stepper } from "@/components/controls";
import { PhotoCapture } from "@/components/PhotoCapture";
import { send } from "@/lib/offline";

type Angle = "front" | "side" | "back";
type Ids = Record<Angle, number | null>;

interface Decision {
  decision: string;
  level: number;
  effectiveLevel: number;
  reason: string;
}

export function CheckinClient({
  date,
  photosOnly,
  isSunday,
  isDay1,
  ghosts,
  existing,
  measurement,
  startWaist,
}: {
  date: string;
  photosOnly: boolean;
  isSunday: boolean;
  isDay1: boolean;
  ghosts: Ids;
  existing: Ids;
  measurement: { waistIn: number | null; chestIn: number | null; armIn: number | null; thighIn: number | null } | null;
  startWaist: number | null;
}) {
  const [waist, setWaist] = useState<number | null>(measurement?.waistIn ?? startWaist);
  const [chest, setChest] = useState<number | null>(measurement?.chestIn ?? null);
  const [arm, setArm] = useState<number | null>(measurement?.armIn ?? null);
  const [thigh, setThigh] = useState<number | null>(measurement?.thighIn ?? null);
  const [more, setMore] = useState(Boolean(measurement?.chestIn || measurement?.armIn || measurement?.thighIn));
  const [fed, setFed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ decision: Decision | null } | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await send<{ decision: Decision | null }>(
      "/api/checkin",
      "POST",
      { date, waistIn: waist, chestIn: chest, armIn: arm, thighIn: thigh, fasted: !fed },
      { queue: false },
    );
    setBusy(false);
    if (!res.ok) return setError(res.error ?? "Couldn't save.");
    setResult({ decision: res.data?.decision ?? null });
  }

  const lvl = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  return (
    <>
      <div className="flex items-start gap-3 border-l-4 border-blood pl-3 text-sm text-bone">
        <Lightbulb size={20} strokeWidth={2.5} className="mt-0.5 shrink-0" aria-hidden />
        Same lighting, same spot, morning, before food. Line yourself up with the ghost.
      </div>

      <section className="space-y-3">
        {(["front", "side", "back"] as Angle[]).map((a) => (
          <PhotoCapture
            key={a}
            date={date}
            angle={a}
            ghostId={isDay1 ? null : ghosts[a]}
            existingId={existing[a]}
            onSaved={() => {}}
          />
        ))}
      </section>

      {photosOnly ? (
        <Link href="/" className="slam head flex h-16 items-center justify-center border-2 border-blood bg-blood text-[24px] text-bone">
          Done
        </Link>
      ) : result ? (
        <section className="slab-blood p-4">
          <h2 className="head text-[26px] text-bone">Next week</h2>
          {result.decision ? (
            <>
              <p className="num mt-2 text-[40px] leading-none text-bone">Level {lvl(result.decision.effectiveLevel)}</p>
              <p className="mt-3 text-bone">{result.decision.reason}</p>
            </>
          ) : (
            <p className="mt-2 text-bone">
              Measurements saved. {isSunday ? "Plan hasn't started, no decision yet." : "Portions only change at the Sunday check-in."}
            </p>
          )}
          <Link href="/" className="slam head mt-4 flex h-14 items-center justify-center border-2 border-bone text-xl text-bone">
            Back to today
          </Link>
        </section>
      ) : (
        <section className="slab p-4">
          <h2 className="head text-[22px] text-bone">Tape</h2>
          <p className="head mt-3 mb-1 text-base text-ash">Waist at belly button (in)</p>
          <Stepper label="Waist" value={waist} onChange={setWaist} step={0.25} decimals={2} min={25} max={60} size="lg" />
          {more ? (
            <div className="mt-4 space-y-3">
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
            <button type="button" onClick={() => setMore(true)} className="mt-2 min-h-12 text-sm text-ash underline">
              Add chest, arm, thigh
            </button>
          )}
          <button type="button" role="switch" aria-checked={fed} onClick={() => setFed(!fed)} className="mt-3 flex min-h-12 w-full items-center justify-between gap-3 text-left">
            <span className="text-bone">Ate or drank before this?</span>
            <span className={`head flex h-9 w-20 items-center justify-center border-2 text-base ${fed ? "border-blood bg-blood text-bone" : "border-edge bg-slab-2 text-ash"}`}>{fed ? "Yes" : "No"}</span>
          </button>
          {fed && <p className="text-sm text-ash">Fed tape readings don&apos;t count toward milestones when a fasted one is within 3 days.</p>}
          {error && <p role="alert" className="mt-3 border-l-4 border-blood pl-3 text-bone">{error}</p>}
          <button type="button" disabled={busy || waist == null} onClick={submit} className="slam head mt-4 h-16 w-full border-2 border-blood bg-blood text-[24px] text-bone shadow-[4px_4px_0_#000] disabled:opacity-50">
            {busy ? "Saving..." : isSunday ? "Save and judge the week" : "Save"}
          </button>
        </section>
      )}
    </>
  );
}
