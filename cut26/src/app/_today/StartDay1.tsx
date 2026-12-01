"use client";

import { Flag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Stepper } from "@/components/controls";
import { checkBaseline, planBaseline, roundWaist, roundWeight, type BaselineChoice } from "@/engine/baseline";
import { localHour, planDate } from "@/lib/time";
import { send } from "@/lib/offline";

/** First launch. Stays at the top of Today until the baseline is saved. */
export function StartDay1({ plannedStart, expected }: { plannedStart: string; expected: [number, number] }) {
  const router = useRouter();
  const [weight, setWeight] = useState<number | null>(null);
  const [waist, setWaist] = useState<number | null>(null);
  const [weightText, setWeightText] = useState("");
  const [stage, setStage] = useState<"enter" | "confirm" | "when">("enter");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = useMemo(() => checkBaseline(weight, waist, expected), [weight, waist, expected]);
  const plan = useMemo(() => {
    const now = new Date();
    return planBaseline(planDate(now), localHour(now), plannedStart);
  }, [plannedStart]);

  async function save(choice: BaselineChoice) {
    setBusy(true);
    setError(null);
    const res = await send<{ saved: boolean }>(
      "/api/baseline",
      "POST",
      { weightLb: weight, waistIn: waist, choice: choice.key },
      { queue: false },
    );
    setBusy(false);
    if (!res.ok) return setError(res.error ?? "Couldn't save.");
    router.refresh();
  }

  function next() {
    if (check.errors.length) return setError(check.errors.join(" "));
    setError(null);
    if (stage === "enter" && check.warnings.length) return setStage("confirm");
    if (plan.auto) return void save(plan.auto);
    setStage("when");
  }

  return (
    <section className="slab-blood p-4" aria-labelledby="day1-title">
      <h2 id="day1-title" className="head flex items-center gap-2 text-[30px] text-bone">
        <Flag size={26} strokeWidth={2.5} className="text-blood" aria-hidden />
        Start Day 1
      </h2>
      <p className="mt-1 text-sm text-ash">Morning, fasted, after the bathroom. This sets every target.</p>

      {stage === "enter" && (
        <div className="mt-4 space-y-5">
          <label className="block">
            <span className="head text-lg text-bone">Weight (lb)</span>
            <input
              inputMode="decimal"
              placeholder={`${expected[0]}.0`}
              aria-label="Morning weight in pounds"
              value={weightText}
              onChange={(e) => {
                setWeightText(e.target.value);
                const n = Number(e.target.value);
                setWeight(e.target.value.trim() && Number.isFinite(n) ? roundWeight(n) : null);
              }}
              className="num mt-2 h-20 w-full border-2 border-bone bg-void px-4 text-center text-[52px] text-bone outline-none placeholder:text-edge focus:border-blood"
            />
          </label>
          <div>
            <span className="head text-lg text-bone">Waist at belly button (in)</span>
            <div className="mt-2">
              <Stepper
                label="Waist in inches"
                value={waist}
                onChange={(v) => setWaist(roundWaist(v))}
                step={0.25}
                decimals={2}
                min={25}
                max={60}
                size="lg"
              />
            </div>
            {waist == null && (
              <button type="button" className="mt-2 text-sm text-ash underline" onClick={() => setWaist(40)}>
                Start the stepper at 40
              </button>
            )}
          </div>
          <p className="text-sm text-ash">Photos are optional. Add them after this, any time today.</p>
          {error && <p role="alert" className="border-l-4 border-blood pl-3 text-bone">{error}</p>}
          <button type="button" onClick={next} disabled={busy} className="slam head h-16 w-full border-2 border-blood bg-blood text-[24px] text-bone shadow-[4px_4px_0_#000] disabled:opacity-50">
            Save
          </button>
        </div>
      )}

      {stage === "confirm" && (
        <div className="mt-4 space-y-4">
          <p className="num text-[40px] text-bone">
            {weight} lb · {waist} in
          </p>
          {check.warnings.map((w) => (
            <p key={w} className="border-l-4 border-blood pl-3 text-bone">{w}</p>
          ))}
          <p className="text-bone">Sure these are right?</p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setStage("enter")} className="slam head h-14 border-2 border-edge bg-slab-2 text-xl text-bone">Fix it</button>
            <button
              type="button"
              disabled={busy}
              onClick={() => (plan.auto ? void save(plan.auto) : setStage("when"))}
              className="slam head h-14 border-2 border-blood bg-blood text-xl text-bone"
            >
              They&apos;re right
            </button>
          </div>
        </div>
      )}

      {stage === "when" && (
        <div className="mt-4 space-y-3">
          <p className="head text-xl text-bone">{plan.question}</p>
          {plan.choices.map((c) => (
            <button
              key={c.key}
              type="button"
              disabled={busy}
              onClick={() => void save(c)}
              className="slam head h-14 w-full border-2 border-edge bg-slab-2 text-xl text-bone first:border-blood first:bg-blood"
            >
              {c.label}
            </button>
          ))}
          {error && <p role="alert" className="border-l-4 border-blood pl-3 text-bone">{error}</p>}
          <button type="button" onClick={() => setStage("enter")} className="h-12 w-full text-ash underline">Back</button>
        </div>
      )}
    </section>
  );
}
