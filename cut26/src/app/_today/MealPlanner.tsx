"use client";

import { Bed, Check, Dumbbell, Utensils } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { planDay, slotPlans, type LoggedMeal, type MealChoice, type ScheduledSlot } from "@/engine/daySchedule";
import { nextPancakeStock, stockLabel } from "@/engine/pancakes";
import type { AdjustedSlot } from "@/engine/portions";
import { send } from "@/lib/offline";
import { bedtimeEpoch, epochForPlanTime, formatTime, hhmmOf, planDayBounds, zonedEpoch } from "@/lib/time";
import { mealSlots, unlimitedFoods } from "@/plan/meals";
import type { MealOption, PortionLevel } from "@/plan/types";

const nowMs = () => Date.now();

export interface MealRow {
  slot: string;
  optionKey: string | null;
  customText: string | null;
  proteinG: number;
  eatenAt: number;
  source: "tap" | "manual";
}

const PLANS = slotPlans(mealSlots);
const nameOf = (m: MealRow) =>
  m.customText ?? PLANS.find((s) => s.key === m.slot)?.options.find((o) => o.key === m.optionKey)?.name ?? (m.optionKey === "fairlife_shake" ? "Fairlife shake" : "Meal");
const toLogged = (m: MealRow): LoggedMeal => ({ slot: m.slot, optionKey: m.optionKey, name: nameOf(m), proteinG: m.proteinG, eatenAt: m.eatenAt, source: m.source });
const span = (w?: [number, number]) => (w ? `${formatTime(w[0])} to ${formatTime(w[1])}` : "");

const STATUS_TAG: Record<ScheduledSlot["status"], string | null> = {
  eaten: null,
  upcoming: null,
  covered: "Covered",
  skipped: "Skipped",
  missed: "Missed",
};

export function MealPlanner({
  date,
  initialMeals,
  adjusted,
  level,
  dayType,
  workout,
  bedtime,
  proteinTarget,
  pancakeStock,
  header,
}: {
  date: string;
  initialMeals: MealRow[];
  adjusted: AdjustedSlot[];
  level: PortionLevel;
  dayType: "training" | "rest" | "dj";
  workout: { startedAt: number | null; endedAt: number | null; plannedTime: string | null; minutes: number } | null;
  bedtime: string;
  proteinTarget: number;
  pancakeStock: number;
  header: ReactNode;
}) {
  const [meals, setMeals] = useState<MealRow[]>(initialMeals);
  const [now, setNow] = useState(nowMs);
  const [note, setNote] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [stock, setStock] = useState(pancakeStock);
  // A Sunday batch check refreshes the page with a new count.
  const [stockProp, setStockProp] = useState(pancakeStock);
  if (stockProp !== pancakeStock) {
    setStockProp(pancakeStock);
    setStock(pancakeStock);
  }

  useEffect(() => {
    const t = setInterval(() => setNow(nowMs()), 60_000);
    return () => clearInterval(t);
  }, []);

  const plan = useMemo(() => {
    const [dayStart, dayEnd] = planDayBounds(date);
    return planDay({
      date,
      now,
      dayStart,
      dayEnd,
      bedtime: bedtimeEpoch(date, bedtime),
      slots: PLANS,
      meals: meals.map(toLogged),
      workout: workout
        ? {
            startedAt: workout.startedAt,
            endedAt: workout.endedAt,
            plannedAt: workout.plannedTime ? zonedEpoch(date, workout.plannedTime) : null,
            minutes: workout.minutes,
          }
        : null,
      level,
      dayType,
      proteinTarget,
    });
  }, [date, now, meals, workout, bedtime, level, dayType, proteinTarget]);

  async function log(slot: string, choice: { optionKey: string | null; customText: string | null; proteinG: number }) {
    const row: MealRow = { slot, ...choice, eatenAt: nowMs(), source: "tap" };
    const prev = meals.find((m) => m.slot === slot) ?? null;
    setNow(nowMs());
    setMeals((ms) => [...ms.filter((m) => m.slot !== slot), row]);
    setStock((n) => nextPancakeStock(n, prev, row));
    const res = await send<{ pancakeStock?: number }>("/api/meals", "POST", { date, slot, ...choice, eatenAt: row.eatenAt, eatenAtSource: "tap" });
    if (res.data?.pancakeStock != null) setStock(res.data.pancakeStock);
    setNote(res.ok ? (res.queued ? "Saved offline. Syncs when you're back." : null) : (res.error ?? "Couldn't save."));
  }
  async function unlog(slot: string) {
    const prev = meals.find((m) => m.slot === slot) ?? null;
    setMeals((ms) => ms.filter((m) => m.slot !== slot));
    setStock((n) => nextPancakeStock(n, prev, null));
    const res = await send<{ pancakeStock?: number }>("/api/meals", "DELETE", { date, slot });
    if (res.data?.pancakeStock != null) setStock(res.data.pancakeStock);
    if (!res.ok) setNote(res.error ?? "Couldn't save.");
  }
  async function retime(slot: string, hhmm: string) {
    const eatenAt = epochForPlanTime(date, hhmm);
    setMeals((ms) => ms.map((m) => (m.slot === slot ? { ...m, eatenAt, source: "manual" } : m)));
    setEditing(null);
    await send("/api/meals", "PATCH", { date, slot, eatenAt });
  }

  const pct = Math.min(100, (plan.consumed / plan.target) * 100);
  const adjustedFor = (k: string) => adjusted.find((a) => a.key === k);

  return (
    <section className="slab p-4" aria-labelledby="meals-title">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 id="meals-title" className="head flex items-center gap-2 text-[22px] text-bone">
          <Utensils size={22} strokeWidth={2.5} aria-hidden /> Meals
        </h2>
        {header}
      </header>

      {/* Protein */}
      <div>
        <div className="flex items-baseline justify-between">
          <span className="head text-sm text-ash">Protein</span>
          <span className="num text-lg text-bone">
            {Math.round(plan.consumed)} / {plan.target} g
          </span>
        </div>
        <div className="mt-1 h-4 border-2 border-edge bg-void" role="progressbar" aria-valuemin={0} aria-valuemax={plan.target} aria-valuenow={Math.round(plan.consumed)} aria-label="Protein today">
          <div className={`h-full transition-[width] duration-300 ${pct >= 100 ? "bg-acid" : "bg-bone"}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {plan.bedtimeShake && (
        <p className={`mt-3 border-l-4 pl-3 text-bone ${plan.bedtimeShake.recommend ? "border-blood" : "border-edge"}`}>
          <span className="head mr-1">Bedtime shake: {plan.bedtimeShake.recommend ? "Yes." : "No."}</span>
          {plan.bedtimeShake.reason}
        </p>
      )}
      {plan.notes.map((n) => (
        <p key={n} className="mt-3 border-l-4 border-blood pl-3 text-bone">{n}</p>
      ))}
      {note && <p role="status" className="mt-3 border-l-4 border-blood pl-3 text-sm text-bone">{note}</p>}

      {/* Rest of today */}
      <h3 className="head mt-4 mb-2 text-lg text-ash">Rest of today</h3>
      <ol className="relative ml-2 border-l-2 border-edge">
        {plan.timeline.map((it) => {
          const k = it.kind === "meal" ? `${it.slot.key}-${it.slot.status}-${it.at}` : `${it.kind}-${it.at}`;
          if (it.kind === "bedtime") {
            return (
              <li key={k} className="slot-in relative py-2 pl-5">
                <Dot tone="bone" />
                <span className="head flex items-center gap-2 text-bone">
                  <Bed size={18} strokeWidth={2.5} aria-hidden /> Lights out
                </span>
                <span className="num text-sm text-ash">{formatTime(it.at)}</span>
              </li>
            );
          }
          if (it.kind === "workout") {
            return (
              <li key={k} className="slot-in relative py-2 pl-5">
                <Dot tone={it.status === "done" ? "acid" : "blood"} />
                <span className="head flex items-center gap-2 text-bone">
                  <Dumbbell size={18} strokeWidth={2.5} aria-hidden />
                  Workout {it.status === "in_progress" ? "(going)" : it.status === "planned" ? "(planned)" : ""}
                </span>
                <span className="num text-sm text-ash">
                  {formatTime(it.at)} to {formatTime(it.end)}
                </span>
              </li>
            );
          }
          const s = it.slot;
          const dim = s.status === "skipped" || s.status === "missed" || s.status === "covered";
          return (
            <li key={k} className={`slot-in relative py-2 pl-5 ${dim ? "opacity-55" : ""}`}>
              <Dot tone={s.status === "eaten" ? "acid" : dim ? "edge" : "blood"} />
              <span className="text-bone">
                <span className="head">{s.name}</span>
                {s.option && <span className="text-sm text-ash"> · {s.status === "eaten" ? s.eaten?.name : s.option.name}</span>}
              </span>
              <span className="num block text-sm text-ash">
                {s.status === "eaten" ? formatTime(s.at) : s.window ? span(s.window) : (STATUS_TAG[s.status] ?? "")}
                {STATUS_TAG[s.status] && s.window ? ` · ${STATUS_TAG[s.status]}` : ""}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Slots */}
      <ul className="mt-4 divide-y-2 divide-edge">
        {plan.slots.map((s) => {
          const cfg = PLANS.find((p) => p.key === s.key)!;
          const adj = adjustedFor(s.key);
          const eaten = meals.find((m) => m.slot === s.key);
          const rec = s.option ?? cfg.options[0];
          const dim = !eaten && (s.status === "skipped" || s.status === "missed" || s.status === "covered");
          const fullOpt = mealSlots.find((m) => m.key === s.key)?.options.find((o) => o.key === (eaten?.optionKey ?? rec.key));
          return (
            <li key={s.key} className={`py-3 ${dim ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-3">
                <CheckBox
                  done={Boolean(eaten)}
                  label={`${s.name}: ${eaten ? "eaten, tap to undo" : `log ${rec.name}`}`}
                  onClick={() => (eaten ? unlog(s.key) : log(s.key, { optionKey: rec.key, customText: null, proteinG: rec.proteinG }))}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-bone">
                    <span className="head text-lg">{s.name}</span>{" "}
                    {STATUS_TAG[s.status] && !eaten && <span className="head ml-1 border border-edge px-1 text-xs text-ash">{STATUS_TAG[s.status]}</span>}
                  </p>
                  <p className="num text-sm text-ash">
                    {eaten ? formatTime(eaten.eatenAt) : s.window ? span(s.window) : ""}
                    {eaten?.source === "manual" ? " (edited)" : ""}
                  </p>
                </div>
              </div>

              <div className="ml-11 text-sm">
                <p className="font-semibold text-bone">
                  {eaten ? nameOf(eaten) : rec.name}
                  <span className="num font-bold text-ash"> · ~{Math.round(eaten?.proteinG ?? rec.proteinG)} g</span>
                </p>
                {!eaten && fullOpt && (
                  <ul className="mt-1 list-[square] pl-5 text-ash marker:text-blood">
                    {fullOpt.portions.map((p) => <li key={p}>{p}</li>)}
                    {(adj?.options.find((o) => o.key === fullOpt.key)?.starchChoices ?? fullOpt.starchChoices) && (
                      <li>One of: {(adj?.options.find((o) => o.key === fullOpt.key)?.starchChoices ?? fullOpt.starchChoices)!.join(", or ")}</li>
                    )}
                  </ul>
                )}
                {!eaten && adj?.adjustment && <p className="mt-1 border-l-4 border-blood pl-3 text-bone">{adj.adjustment}</p>}
                {!eaten && adj?.addOn && <p className="mt-1 text-bone">+ {adj.addOn.portions.join(" + ")}</p>}
                {s.reason && s.status !== "eaten" && (
                  <p className="mt-1 text-ash">
                    <span className="head mr-1 text-bone">Why</span>
                    {s.reason}
                  </p>
                )}
                {eaten && (
                  <div className="mt-1 flex items-center gap-3">
                    {editing === s.key ? (
                      <input
                        type="time"
                        autoFocus
                        aria-label={`${s.name} time`}
                        defaultValue={hhmmOf(eaten.eatenAt)}
                        onBlur={(e) => (e.target.value ? retime(s.key, e.target.value) : setEditing(null))}
                        className="num h-12 border-2 border-edge bg-void px-2 text-bone"
                      />
                    ) : (
                      <button type="button" onClick={() => setEditing(s.key)} className="min-h-12 text-ash underline">
                        edit time
                      </button>
                    )}
                  </div>
                )}
                <Options
                  slot={cfg.options}
                  full={mealSlots.find((m) => m.key === s.key)?.options ?? []}
                  stock={stock}
                  extra={s.option && !cfg.options.some((o) => o.key === s.option!.key) ? s.option : null}
                  eatenKey={eaten ? (eaten.optionKey ?? "custom") : null}
                  onPick={(c) => log(s.key, c)}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-ash">Unlimited: {unlimitedFoods.join(", ")}.</p>
    </section>
  );
}

function Dot({ tone }: { tone: "acid" | "blood" | "bone" | "edge" }) {
  const c = { acid: "bg-acid", blood: "bg-blood", bone: "bg-bone", edge: "bg-edge" }[tone];
  return <span aria-hidden className={`absolute top-3.5 -left-[7px] h-3 w-3 ${c}`} />;
}

function CheckBox({ done, onClick, label }: { done: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={onClick}
      className={`slam flex h-12 w-12 shrink-0 items-center justify-center border-2 ${done ? "border-acid bg-acid text-void" : "border-ash text-transparent"}`}
    >
      <Check size={26} strokeWidth={3.5} aria-hidden />
    </button>
  );
}

const PROTEIN_PICKS = [
  { label: "Low ~15 g", g: 15 },
  { label: "Med ~30 g", g: 30 },
  { label: "High ~50 g", g: 50 },
];

function Options({
  slot,
  full,
  stock,
  extra,
  eatenKey,
  onPick,
}: {
  slot: MealChoice[];
  full: MealOption[];
  stock: number;
  extra: MealChoice | null;
  eatenKey: string | null;
  onPick: (c: { optionKey: string | null; customText: string | null; proteinG: number }) => void;
}) {
  const [text, setText] = useState("");
  const [g, setG] = useState(30);
  const [addOns, setAddOns] = useState<Record<string, boolean>>({});
  const list = extra ? [extra, ...slot] : slot;
  return (
    <details className="mt-1">
      <summary className="head inline-flex min-h-12 items-center text-[15px] text-bone underline decoration-blood decoration-2 underline-offset-4">
        Other options ({list.length})
      </summary>
      <ul className="space-y-1">
        {list.map((o) => {
          const on = eatenKey === o.key;
          const cfg = full.find((f) => f.key === o.key);
          const addOn = cfg?.addOn;
          const withAddOn = Boolean(addOn && addOns[o.key]);
          const out = cfg?.stock != null && stock <= 0;
          const protein = o.proteinG + (withAddOn && addOn ? addOn.proteinG : 0);
          return (
            <li key={o.key}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onPick({
                    optionKey: o.key,
                    customText: withAddOn && addOn ? `${o.name} ${addOn.label}` : null,
                    proteinG: protein,
                  })
                }
                className={`slam flex min-h-12 w-full items-center justify-between gap-2 border-2 px-3 text-left ${on ? "border-acid bg-slab-2" : "border-edge bg-slab-2"} ${out && !on ? "opacity-50" : ""}`}
              >
                <span className="text-bone">{o.name}</span>
                <span className="num shrink-0 text-ash">{on ? "✓ " : ""}~{protein} g</span>
              </button>
              {cfg?.stock && (
                <div className="px-1 pt-1 text-xs text-ash">
                  <p className={out ? "head text-sm" : "num"}>{stockLabel(stock)}</p>
                  <p>{cfg.note}</p>
                </div>
              )}
              {addOn && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={withAddOn}
                  onClick={() => setAddOns((a) => ({ ...a, [o.key]: !a[o.key] }))}
                  className="flex min-h-12 w-full items-center gap-3 px-1 text-left text-sm"
                >
                  <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 font-black ${withAddOn ? "border-acid bg-acid text-void" : "border-ash text-transparent"}`}>
                    ✓
                  </span>
                  <span className="text-bone">{addOn.label}</span>
                  <span className="num ml-auto text-ash">+{addOn.proteinG} g</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-2 space-y-2 border-2 border-edge p-2">
        <p className="head text-sm text-ash">Something else</p>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What you ate"
          aria-label="Something else: what you ate"
          className="h-12 w-full border-2 border-edge bg-void px-3 text-bone outline-none focus:border-bone"
        />
        <div className="flex gap-1.5" role="radiogroup" aria-label="Protein estimate">
          {PROTEIN_PICKS.map((p) => (
            <button key={p.g} type="button" role="radio" aria-checked={g === p.g} onClick={() => setG(p.g)}
              className={`slam head h-12 flex-1 border-2 text-sm ${g === p.g ? "border-bone bg-bone text-void" : "border-edge bg-slab-2 text-ash"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!text.trim()}
          onClick={() => onPick({ optionKey: null, customText: text.trim(), proteinG: g })}
          className="slam head h-12 w-full border-2 border-bone text-base text-bone disabled:opacity-40"
        >
          Log it
        </button>
      </div>
    </details>
  );
}
