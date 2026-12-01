"use client";

import { BatteryLow, Droplet, Footprints, Pill, Utensils, Wine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Chips, Stepper, Toggle } from "@/components/controls";
import type { AdjustedSlot } from "@/engine/portions";
import { formatProtein } from "@/lib/format";
import { send } from "@/lib/offline";
import { sundayPrep, supplements, unlimitedFoods, water, weekendRules } from "@/plan/meals";

type Meals = Record<string, { done?: boolean } | { onPlan?: number } | { note?: string } | Record<string, boolean> | undefined>;

export interface DayState {
  dayType: "normal" | "restaurant" | "dj" | "holiday";
  mealsJson: Meals;
  waterStanleys: number;
  steps: number | null;
  sleepHours: number | null;
  energy: number | null;
  soreness: number | null;
  supplementsJson: Record<string, boolean>;
}

function Panel({ title, icon, right, children }: { title: string; icon?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="slab p-4">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="head flex items-center gap-2 text-[22px] text-bone">
          {icon}
          {title}
        </h2>
        {right}
      </header>
      {children}
    </section>
  );
}

const ic = (C: typeof Droplet) => <C size={22} strokeWidth={2.5} aria-hidden />;

export function DayPanel({
  date,
  initial,
  meals,
  levelBadge,
  levelSummary,
  why,
  dayOfWeek,
  stepTarget,
  refreshOnRecovery,
}: {
  date: string;
  initial: DayState;
  meals: AdjustedSlot[];
  levelBadge: ReactNode;
  levelSummary: string;
  why: ReactNode;
  dayOfWeek: string;
  stepTarget: number;
  refreshOnRecovery: boolean;
}) {
  const router = useRouter();
  const [s, setS] = useState<DayState>(initial);
  const [note, setNote] = useState<string | null>(null);
  const stepsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function patch(p: Partial<DayState>, refresh = false) {
    setS((cur) => ({ ...cur, ...p }));
    const res = await send("/api/day", "PATCH", { date, ...p });
    setNote(res.ok ? (res.queued ? "Saved offline. Syncs when you're back." : null) : (res.error ?? "Couldn't save."));
    if (refresh && res.ok && !res.queued) router.refresh();
  }

  const m = s.mealsJson;
  const slotDone = (k: string) => Boolean((m[k] as { done?: boolean } | undefined)?.done);
  const toggleMeal = (k: string) => patch({ mealsJson: { ...m, [k]: { done: !slotDone(k) } } });
  const prep = (m._prep as Record<string, boolean> | undefined) ?? {};
  const onPlan = (m._restaurant as { onPlan?: number } | undefined)?.onPlan ?? null;
  const postGig = (m._postgig as { note?: string } | undefined)?.note ?? "";
  const [gigDraft, setGigDraft] = useState(postGig);

  return (
    <>
      {note && <p role="status" className="border-l-4 border-blood pl-3 text-sm text-bone">{note}</p>}

      {/* Recovery quick check (6e) */}
      <Panel title="Quick check" icon={ic(BatteryLow)} right={<span className="text-sm text-ash">Optional</span>}>
        <div className="space-y-4">
          <div>
            <p className="head mb-2 text-base text-ash">Sleep last night (hrs)</p>
            <Stepper
              label="Sleep hours"
              value={s.sleepHours}
              onChange={(v) => patch({ sleepHours: v }, refreshOnRecovery)}
              step={0.5}
              decimals={1}
              min={0}
              max={14}
            />
            {s.sleepHours == null && (
              <button type="button" className="mt-1 min-h-12 text-sm text-ash underline" onClick={() => patch({ sleepHours: 7 }, refreshOnRecovery)}>
                Start at 7
              </button>
            )}
          </div>
          <div>
            <p className="head mb-2 text-base text-ash">Energy</p>
            <Chips label="Energy 1 to 5" value={s.energy} onChange={(v) => patch({ energy: v }, refreshOnRecovery)} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: n }))} />
          </div>
          <div>
            <p className="head mb-2 text-base text-ash">Soreness</p>
            <Chips label="Soreness 1 to 5" value={s.soreness} onChange={(v) => patch({ soreness: v })} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: n }))} />
          </div>
        </div>
      </Panel>

      <div aria-hidden className="rule-barbed w-full" />

      {/* Meals */}
      <Panel title="Meals" icon={ic(Utensils)} right={levelBadge}>
        <p className="text-sm text-ash">{levelSummary}</p>
        {why}
        <ul className="mt-2 divide-y-2 divide-edge">
          {meals.map((slot) => {
            const [first, ...rest] = slot.options;
            return (
              <li key={slot.key} className="py-2">
                <Toggle done={slotDone(slot.key)} onToggle={() => toggleMeal(slot.key)}>
                  <span className="head text-lg">{slot.name}</span>{" "}
                  <span className="num text-sm text-ash">{slot.time}</span>
                </Toggle>
                <div className="ml-11 text-sm">
                  <p className="font-semibold text-bone">
                    {first.name}
                    {first.proteinG ? <span className="num text-ash"> · {formatProtein(first.proteinG)}</span> : null}
                  </p>
                  <ul className="mt-1 list-[square] pl-5 text-ash marker:text-blood">
                    {first.portions.map((p) => <li key={p}>{p}</li>)}
                    {first.starchChoices && <li>One of: {first.starchChoices.join(", or ")}</li>}
                  </ul>
                  {slot.adjustment && <p className="mt-2 border-l-4 border-blood pl-3 text-bone">{slot.adjustment}</p>}
                  {slot.addOn && <p className="mt-1 text-bone">+ {slot.addOn.portions.join(" + ")}</p>}
                  {(rest.length > 0 || slot.optionsNote) && (
                    <details>
                      <summary className="head inline-flex min-h-12 items-center text-[15px] text-bone underline decoration-blood decoration-2 underline-offset-4">
                        Other options ({rest.length})
                      </summary>
                      {slot.optionsNote && <p className="mb-2 text-ash">{slot.optionsNote}</p>}
                      {rest.map((o) => (
                        <div key={o.key} className="mb-2">
                          <p className="font-semibold text-bone">{o.name}<span className="num text-ash"> · {formatProtein(o.proteinG)}</span></p>
                          <p className="text-ash">{o.portions.join(", ")}</p>
                          <p className="text-ash">{o.note}</p>
                        </div>
                      ))}
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-ash">Unlimited: {unlimitedFoods.join(", ")}.</p>
      </Panel>

      {/* Day type */}
      <Panel title="Day type" icon={ic(Wine)}>
        <Chips
          label="Day type"
          value={s.dayType}
          onChange={(v) => patch({ dayType: v })}
          options={[
            { value: "normal", label: "Normal" },
            { value: "restaurant", label: "Food out" },
            { value: "dj", label: "DJ" },
            { value: "holiday", label: "Holiday" },
          ]}
        />
        {s.dayType === "restaurant" && (
          <div className="mt-4">
            <p className="text-sm text-bone">{weekendRules.restaurant.rule}</p>
            <p className="head mt-3 mb-2 text-base text-ash">How on plan? (1 to 5)</p>
            <Chips label="On plan 1 to 5" value={onPlan} onChange={(v) => patch({ mealsJson: { ...m, _restaurant: { onPlan: v } } })} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: n }))} />
          </div>
        )}
        {(s.dayType === "dj" || dayOfWeek === "fri") && (
          <div className="mt-4 space-y-2 text-sm">
            <p className="text-bone">{weekendRules.djNight.rule}</p>
            <p className="head text-base text-bone">{weekendRules.postGig.title}</p>
            <p className="text-bone">{weekendRules.postGig.firstChoice}</p>
            <ul className="text-ash">
              {weekendRules.postGig.damageControl.map((d) => (
                <li key={d.place}><span className="font-bold text-bone">{d.place}:</span> {d.order}</li>
              ))}
            </ul>
            <label className="block">
              <span className="head text-base text-ash">Post-gig: what you ate</span>
              <input
                value={gigDraft}
                onChange={(e) => setGigDraft(e.target.value)}
                onBlur={() => gigDraft !== postGig && patch({ dayType: "dj", mealsJson: { ...m, _postgig: { note: gigDraft } } })}
                placeholder="Gig box"
                className="mt-1 h-12 w-full border-2 border-edge bg-void px-3 text-bone outline-none focus:border-bone"
              />
            </label>
          </div>
        )}
        {s.dayType === "holiday" && <p className="mt-3 text-sm text-ash">{weekendRules.holiday.rule}</p>}
      </Panel>

      {dayOfWeek === "sun" && (
        <Panel title="Sunday prep" right={<span className="num text-sm text-ash">{sundayPrep.minutes[0]} to {sundayPrep.minutes[1]} min</span>}>
          {sundayPrep.items.map((it) => (
            <Toggle key={it.key} done={Boolean(prep[it.key])} onToggle={() => patch({ mealsJson: { ...m, _prep: { ...prep, [it.key]: !prep[it.key] } } })}>
              <span className="text-sm">{it.text}</span>
            </Toggle>
          ))}
        </Panel>
      )}

      {/* Water */}
      <Panel title="Water" icon={ic(Droplet)} right={<span className="num text-lg text-bone">{s.waterStanleys}/{water.stanleysBefore6pm}</span>}>
        <div className="flex gap-2">
          {Array.from({ length: Math.max(water.stanleysBefore6pm, s.waterStanleys) }, (_, i) => {
            const full = i < s.waterStanleys;
            return (
              <button
                key={i}
                type="button"
                aria-pressed={full}
                aria-label={`Stanley ${i + 1}`}
                onClick={() => patch({ waterStanleys: full && i === s.waterStanleys - 1 ? i : i + 1 })}
                className={`slam num flex h-16 flex-1 items-center justify-center border-2 text-lg ${full ? "border-acid bg-acid text-void" : "border-edge bg-slab-2 text-ash"}`}
              >
                {water.stanleyOz} oz
              </button>
            );
          })}
          <button type="button" aria-label="Add a Stanley" onClick={() => patch({ waterStanleys: s.waterStanleys + 1 })} className="slam head h-16 w-16 border-2 border-edge bg-slab-2 text-xl text-bone">
            +1
          </button>
        </div>
        <p className="mt-2 text-sm text-ash">{water.text}</p>
      </Panel>

      {/* Supplements */}
      <Panel title="Supplements" icon={ic(Pill)}>
        {supplements.map((sp) => (
          <Toggle key={sp.key} done={Boolean(s.supplementsJson[sp.key])} onToggle={() => patch({ supplementsJson: { ...s.supplementsJson, [sp.key]: !s.supplementsJson[sp.key] } })}>
            {sp.name}
          </Toggle>
        ))}
      </Panel>

      {/* Steps */}
      <Panel title="Steps" icon={ic(Footprints)} right={<span className="num text-sm text-ash">/ {stepTarget.toLocaleString()}</span>}>
        <Stepper
          label="Steps"
          value={s.steps}
          step={500}
          min={0}
          max={100000}
          onChange={(v) => {
            setS((c) => ({ ...c, steps: v }));
            if (stepsTimer.current) clearTimeout(stepsTimer.current);
            stepsTimer.current = setTimeout(() => void patch({ steps: v }), 800);
          }}
        />
        <p className="mt-2 text-sm text-ash">Optional. Copy it from the Health app or skip.</p>
      </Panel>
    </>
  );
}
