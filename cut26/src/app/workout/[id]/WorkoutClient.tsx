"use client";

import { ArrowLeft, ArrowRight, Check, ChevronLeft, Repeat, SkipForward, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chips, Stepper, alarm, prefersReducedMotion, primeAudio, vibrate } from "@/components/controls";
import { epley, prefill, targetFor, volume, type LoggedSet, type PastSession } from "@/engine/progression";
import type { ServedExercise, SessionPlan } from "@/engine/session-plan";
import { COPY } from "@/lib/copy";
import { formatRest } from "@/lib/format";
import { clientId as newId, send } from "@/lib/offline";
import { VIBRATE } from "@/lib/theme";
import { localHour } from "@/lib/time";
import { exercises, sessionTemplates } from "@/plan/workouts";

export interface WorkoutInit {
  id: number;
  date: string;
  status: string;
  plan: SessionPlan;
  history: Record<string, PastSession[]>;
  best: Record<string, number>;
  logged: (LoggedSet & { clientId: string; exerciseKey: string; setIndex: number; isMakeup: boolean })[];
  swaps: { fromKey: string; toKey: string; sameMovement: boolean }[];
}

interface Row extends LoggedSet {
  clientId: string | null; // set once logged
  isMakeup: boolean;
}

interface Slot {
  rx: ServedExercise;
  swap: { toKey: string; sameMovement: boolean } | null;
  skipped: boolean;
  rows: Row[];
}

const loggedKeyOf = (s: Slot) => (s.swap && !s.swap.sameMovement ? s.swap.toKey : s.rx.exerciseKey);
const shownKeyOf = (s: Slot) => s.swap?.toKey ?? s.rx.exerciseKey;
const range = (s: Slot) => ({ sets: s.rx.sets, repMin: s.rx.repMin, repMax: s.rx.repMax });

function buildRows(rx: ServedExercise, history: PastSession[], key: string, done: WorkoutInit["logged"]): Row[] {
  const ex = exercises[key];
  const total = rx.sets + rx.makeupSets;
  const t = targetFor({ sets: rx.sets, repMin: rx.repMin, repMax: rx.repMax }, ex, history);
  const pre = prefill({ sets: rx.sets, repMin: rx.repMin, repMax: rx.repMax }, history, t, total);
  return pre.map((p, i) => {
    const hit = done.find((d) => d.exerciseKey === key && d.setIndex === i);
    return hit
      ? { weightLb: hit.weightLb, reps: hit.reps, rir: hit.rir, clientId: hit.clientId, isMakeup: hit.isMakeup }
      : { ...p, clientId: null, isMakeup: i >= rx.sets };
  });
}

function initSlots(init: WorkoutInit): Slot[] {
  return init.plan.exercises.map((rx) => {
    const sw = init.swaps.find((s) => s.fromKey === rx.exerciseKey);
    const swap = sw ? { toKey: sw.toKey, sameMovement: sw.sameMovement } : null;
    const key = swap && !swap.sameMovement ? swap.toKey : rx.exerciseKey;
    return { rx, swap, skipped: false, rows: buildRows(rx, init.history[key] ?? [], key, init.logged) };
  });
}

const nowMs = () => Date.now();

const fmtSet = (s: LoggedSet, timed?: boolean) =>
  `${s.weightLb} x ${s.reps}${timed ? "s" : ""}${s.rir != null ? ` @${s.rir >= 3 ? "3+" : s.rir}` : ""}`;

export function WorkoutClient({ init }: { init: WorkoutInit }) {
  const router = useRouter();
  const [slots, setSlots] = useState<Slot[]>(() => initSlots(init));
  const [idx, setIdx] = useState(() => {
    const first = initSlots(init).findIndex((s) => s.rows.some((r) => !r.clientId));
    return first === -1 ? 0 : first;
  });
  const [open, setOpen] = useState<number | null>(null);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [now, setNow] = useState(nowMs);
  const [zero, setZero] = useState(false);
  const [prToast, setPrToast] = useState<string | null>(null);
  const [prs, setPrs] = useState<string[]>([]);
  const [shake, setShake] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [finished, setFinished] = useState(init.status === "done" || init.status === "partial");
  const [note, setNote] = useState<string | null>(null);
  const best = useRef<Record<string, number>>({ ...init.best });
  const touchX = useRef<number | null>(null);

  const slot = slots[idx];
  const key = shownKeyOf(slot);
  const lkey = loggedKeyOf(slot);
  const ex = exercises[key];
  const history = useMemo(() => init.history[lkey] ?? [], [init.history, lkey]);
  const lastSession = history.filter((h) => h.sets.length).at(-1);
  const target = targetFor(range(slot), ex, history);
  const activeRow = slot.rows.findIndex((r) => !r.clientId);
  const openRow = open ?? activeRow;

  // Rest timer: tick, and fire the alarm once at zero.
  useEffect(() => {
    if (!rest) return;
    let fired = false;
    let clear: ReturnType<typeof setTimeout> | null = null;
    const t = setInterval(() => {
      const n = nowMs();
      setNow(n);
      if (!fired && n >= rest.endsAt) {
        fired = true;
        setZero(true);
        alarm(VIBRATE.restDone);
        clear = setTimeout(() => {
          setRest(null);
          setZero(false);
        }, 2500);
      }
    }, 250);
    return () => {
      clearInterval(t);
      if (clear) clearTimeout(clear);
    };
  }, [rest]);
  const remaining = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  const updateSlot = useCallback((i: number, fn: (s: Slot) => Slot) => {
    setSlots((all) => all.map((s, j) => (j === i ? fn(s) : s)));
  }, []);

  const setRow = (r: number, patch: Partial<Row>) =>
    updateSlot(idx, (s) => ({ ...s, rows: s.rows.map((row, j) => (j === r ? { ...row, ...patch } : row)) }));

  async function logRow(r: number) {
    primeAudio();
    const row = slot.rows[r];
    if (row.clientId) {
      // Unlog
      const cid = row.clientId;
      setRow(r, { clientId: null });
      await send("/api/sets", "DELETE", { clientId: cid });
      return;
    }
    const cid = newId();
    setRow(r, { clientId: cid });
    setOpen(null);
    vibrate(VIBRATE.setLogged);
    const res = await send("/api/sets", "POST", {
      clientId: cid,
      sessionId: init.id,
      exerciseKey: lkey,
      setIndex: r,
      weightLb: row.weightLb,
      reps: row.reps,
      rir: row.rir,
      isMakeup: row.isMakeup,
    });
    setNote(res.ok ? (res.queued ? "Offline. Sets are saved on this phone and sync later." : null) : (res.error ?? "Couldn't save set."));

    const e = ex?.timed ? null : epley(row.weightLb, row.reps);
    if (e && best.current[lkey] > 0 && e > best.current[lkey] + 0.01) {
      const msg = `${ex.name}: ${row.weightLb} x ${row.reps}`;
      setPrs((p) => [...p, msg]);
      setPrToast(msg);
      alarm(VIBRATE.pr);
      if (!prefersReducedMotion()) {
        setShake(true);
        setTimeout(() => setShake(false), 450);
      }
      setTimeout(() => setPrToast(null), 2600);
    }
    if (e) best.current[lkey] = Math.max(best.current[lkey] ?? 0, e);

    setZero(false);
    const n = nowMs();
    setRest({ endsAt: n + slot.rx.restSec * 1000, total: slot.rx.restSec });
    setNow(n);
  }

  function go(d: number) {
    setOpen(null);
    setIdx((i) => Math.min(slots.length - 1, Math.max(0, i + d)));
  }

  async function chooseSwap(toKey: string | null, sameMovement: boolean) {
    setSheet(false);
    const to = toKey ?? slot.rx.exerciseKey;
    await send("/api/swaps", "POST", { sessionId: init.id, fromKey: slot.rx.exerciseKey, toKey: to, sameMovement });
    updateSlot(idx, (s) => {
      const swap = toKey ? { toKey, sameMovement } : null;
      const k = swap && !swap.sameMovement ? swap.toKey : s.rx.exerciseKey;
      return { ...s, swap, skipped: false, rows: buildRows(s.rx, init.history[k] ?? [], k, init.logged) };
    });
  }

  function skip() {
    updateSlot(idx, (s) => ({ ...s, skipped: true }));
    if (idx < slots.length - 1) go(1);
  }

  async function finish() {
    const complete = slots.every((s) => !s.skipped && s.rows.filter((r) => !r.isMakeup && r.clientId).length >= s.rx.sets);
    const res = await send(`/api/sessions/${init.id}`, "PATCH", { status: complete ? "done" : "partial" });
    if (!res.ok) return setNote(res.error ?? "Couldn't finish.");
    setRest(null);
    setFinished(true);
  }

  if (finished) return <Finish init={init} slots={slots} prs={prs} onDone={() => router.push("/")} />;

  const isTimed = Boolean(ex?.timed);
  const loggedCount = slots.reduce((n, s) => n + s.rows.filter((r) => r.clientId).length, 0);

  return (
    <main
      className={`mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] ${rest ? "pb-44" : "pb-8"} ${shake ? "pr-hit" : ""}`}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if ((e.target as HTMLElement).closest("input,[data-noswipe]")) return;
        if (dx < -70) go(1);
        if (dx > 70) go(-1);
      }}
    >
      <header className="flex items-center justify-between gap-2">
        <Link href="/" className="head flex min-h-12 items-center gap-1 text-base text-ash">
          <ChevronLeft size={22} strokeWidth={2.5} aria-hidden /> Today
        </Link>
        <span className="head text-base text-ash">
          {sessionTemplates[init.plan.templateKey].name} · <span className="num">{idx + 1}/{slots.length}</span>
        </span>
      </header>

      {/* progress pips */}
      <div className="mt-2 flex gap-1" aria-hidden>
        {slots.map((s, i) => {
          const done = s.rows.filter((r) => r.clientId && !r.isMakeup).length >= s.rx.sets;
          return (
            <span
              key={i}
              className={`h-1.5 flex-1 ${i === idx ? "bg-bone" : done ? "bg-acid" : s.skipped ? "bg-blood" : "bg-edge"}`}
            />
          );
        })}
      </div>

      <section className="mt-4">
        <h1 className="head text-[34px] leading-none text-bone">{ex?.name ?? key}</h1>
        {slot.swap && (
          <p className="mt-1 text-sm text-ash">
            Swapped for {exercises[slot.rx.exerciseKey].name}
            {slot.swap.sameMovement ? ". Same history line." : ". Own history line."}
          </p>
        )}
        <p className="mt-2 text-sm text-ash">{ex?.cue}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="num border-2 border-edge px-2 py-1 text-base text-bone">
            {slot.rx.sets} x {slot.rx.repMin === slot.rx.repMax ? slot.rx.repMin : `${slot.rx.repMin}-${slot.rx.repMax}`}
            {isTimed ? " sec" : ""}
            {ex?.perSide ? " each" : ""}
          </span>
          <span className="num border-2 border-edge px-2 py-1 text-base text-bone">rest {formatRest(slot.rx.restSec)}</span>
          <span className="num border-2 border-edge px-2 py-1 text-base text-bone">RIR {slot.rx.rir[0] === slot.rx.rir[1] ? slot.rx.rir[0] : `${slot.rx.rir[0]}-${slot.rx.rir[1]}`}</span>
          {slot.rx.makeupSets > 0 && <span className="head border-2 border-blood bg-blood px-2 py-1 text-sm text-bone">+{slot.rx.makeupSets} make-up</span>}
          {slot.rx.superset && <span className="head border-2 border-edge px-2 py-1 text-sm text-ash">Superset</span>}
        </div>
        <p className="mt-3 border-l-4 border-blood pl-3 text-bone">
          <span className="head mr-1 text-sm text-ash">Target</span> {target.text}
        </p>
      </section>

      {slot.rx.swapPrompt && !slot.swap && (
        <div className="mt-3 border-2 border-blood p-3">
          <p className="text-bone">Skipped twice in a row. Swap this exercise?</p>
          <button type="button" onClick={() => setSheet(true)} className="slam head mt-2 h-12 w-full border-2 border-blood bg-blood text-lg text-bone">
            Swap
          </button>
        </div>
      )}

      {slot.skipped && <p className="mt-3 border-l-4 border-blood pl-3 text-bone">Skipped. Missed sets roll to the next session for this muscle.</p>}

      {/* Sets */}
      <ol className="mt-4 space-y-2">
        {slot.rows.map((row, r) => {
          const last = lastSession?.sets[r];
          const isOpen = r === openRow && !row.clientId;
          return (
            <li key={r} className={`border-2 ${row.clientId ? "border-acid/60 bg-slab" : isOpen ? "border-bone bg-slab" : "border-edge bg-slab"}`}>
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => !row.clientId && setOpen(isOpen ? -1 : r)}
                  className="flex min-h-16 flex-1 items-center gap-3 px-3 text-left"
                  aria-expanded={isOpen}
                  aria-label={`Set ${r + 1}: ${fmtSet(row, isTimed)}. ${row.clientId ? "Logged" : "Tap to edit"}`}
                >
                  <span className="head w-9 text-lg text-ash">{row.isMakeup ? "MU" : `S${r + 1}`}</span>
                  <span className="num text-[26px] leading-none text-bone">
                    {row.weightLb}
                    <span className="mx-1 text-lg text-ash">x</span>
                    {row.reps}
                    {isTimed && <span className="text-lg text-ash">s</span>}
                  </span>
                  <span className="num text-base text-ash">@{row.rir == null ? "-" : row.rir >= 3 ? "3+" : row.rir}</span>
                </button>
                <button
                  type="button"
                  onClick={() => logRow(r)}
                  aria-label={row.clientId ? `Unlog set ${r + 1}` : `Log set ${r + 1}`}
                  className={`slam flex w-20 shrink-0 items-center justify-center border-l-2 ${
                    row.clientId ? "border-acid bg-acid text-void" : "border-edge bg-blood text-bone"
                  }`}
                >
                  <Check size={34} strokeWidth={3.5} aria-hidden />
                </button>
              </div>
              {last && (
                <p className="num border-t border-edge px-3 py-1 text-sm text-ash">
                  Last: {fmtSet(last, isTimed)}
                </p>
              )}
              {isOpen && (
                <div className="space-y-3 border-t-2 border-edge p-3" data-noswipe>
                  <div>
                    <p className="head mb-1 text-sm text-ash">Weight (lb){ex?.load === "bodyweight" ? ", assist is negative" : ""}</p>
                    <Stepper label="Weight" value={row.weightLb} onChange={(v) => setRow(r, { weightLb: v })} step={5} decimals={1} trim min={-300} max={2000} size="lg" />
                  </div>
                  <div>
                    <p className="head mb-1 text-sm text-ash">{isTimed ? "Seconds" : "Reps"}</p>
                    <Stepper label={isTimed ? "Seconds" : "Reps"} value={row.reps} onChange={(v) => setRow(r, { reps: Math.round(v) })} step={isTimed ? 5 : 1} min={0} max={600} size="lg" />
                  </div>
                  <div>
                    <p className="head mb-1 text-sm text-ash">Reps in reserve</p>
                    <Chips label="Reps in reserve" value={row.rir} onChange={(v) => setRow(r, { rir: v })} options={[0, 1, 2, 3].map((n) => ({ value: n, label: n === 3 ? "3+" : n }))} />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {note && <p role="status" className="mt-3 border-l-4 border-blood pl-3 text-sm text-bone">{note}</p>}

      {/* Actions */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setSheet(true)} className="slam head flex h-14 items-center justify-center gap-2 border-2 border-edge bg-slab-2 text-lg text-bone">
          <Repeat size={20} strokeWidth={2.5} aria-hidden /> Swap
        </button>
        <button type="button" onClick={skip} className="slam head flex h-14 items-center justify-center gap-2 border-2 border-edge bg-slab-2 text-lg text-bone">
          <SkipForward size={20} strokeWidth={2.5} aria-hidden /> Skip
        </button>
        <button type="button" disabled={idx === 0} onClick={() => go(-1)} className="slam head flex h-14 items-center justify-center gap-2 border-2 border-edge bg-slab-2 text-lg text-bone disabled:opacity-40">
          <ArrowLeft size={20} strokeWidth={2.5} aria-hidden /> Prev
        </button>
        {idx < slots.length - 1 ? (
          <button type="button" onClick={() => go(1)} className="slam head flex h-14 items-center justify-center gap-2 border-2 border-bone bg-bone text-lg text-void">
            Next <ArrowRight size={20} strokeWidth={2.5} aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={finish} className="slam head h-14 border-2 border-blood bg-blood text-lg text-bone">
            Finish
          </button>
        )}
      </div>
      {idx < slots.length - 1 && loggedCount > 0 && (
        <button type="button" onClick={finish} className="mt-2 h-12 w-full text-sm text-ash underline">
          Finish early
        </button>
      )}

      {/* Rest timer */}
      {rest && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-4 border-blood bg-void pb-[env(safe-area-inset-bottom)]" role="timer" aria-live="off">
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <p className="head text-sm text-ash">Rest</p>
              <p className={`num text-[72px] leading-none ${zero ? "timer-zero" : "text-bone"}`}>
                {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
              </p>
            </div>
            <button type="button" onClick={() => setRest((r) => r && { ...r, endsAt: r.endsAt + 30000 })} className="slam num h-16 w-16 border-2 border-edge bg-slab-2 text-lg text-bone">
              +30
            </button>
            <button type="button" aria-label="End rest" onClick={() => { setRest(null); setZero(false); }} className="slam flex h-16 w-16 items-center justify-center border-2 border-edge bg-slab-2 text-bone">
              <X size={28} strokeWidth={3} aria-hidden />
            </button>
          </div>
        </div>
      )}

      {/* PR toast */}
      {prToast && (
        <div role="alert" className="fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-50 mx-auto max-w-md border-2 border-blood bg-blood p-4 shadow-[4px_4px_0_#000]">
          <p className="head flex items-center gap-2 text-[24px] text-bone">
            <Trophy size={24} strokeWidth={2.5} aria-hidden /> {COPY.prToast}
          </p>
          <p className="num mt-1 text-bone">{prToast}</p>
        </div>
      )}

      {/* Swap sheet */}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/70" onClick={() => setSheet(false)}>
          <div className="w-full border-t-4 border-blood bg-slab p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <p className="head mb-3 text-2xl text-bone">Swap {exercises[slot.rx.exerciseKey].name}</p>
            <ul className="space-y-2">
              {exercises[slot.rx.exerciseKey].swaps.map((sw) => (
                <li key={sw.key} className="flex gap-2">
                  <button type="button" onClick={() => chooseSwap(sw.key, sw.sameMovement)} className="slam flex min-h-14 flex-1 flex-col justify-center border-2 border-edge bg-slab-2 px-3 text-left">
                    <span className="font-semibold text-bone">{sw.name}</span>
                    <span className="text-xs text-ash">{sw.sameMovement ? "Same movement: keeps the history line" : "Own history line"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => chooseSwap(sw.key, !sw.sameMovement)}
                    className="slam head w-24 border-2 border-edge bg-slab-2 px-1 text-xs text-ash"
                    aria-label={`${sw.name}, mark as ${sw.sameMovement ? "different" : "same"} movement`}
                  >
                    {sw.sameMovement ? "Mark different" : "Mark same"}
                  </button>
                </li>
              ))}
              {slot.swap && (
                <li>
                  <button type="button" onClick={() => chooseSwap(null, false)} className="slam head h-14 w-full border-2 border-bone text-lg text-bone">
                    Back to {exercises[slot.rx.exerciseKey].name}
                  </button>
                </li>
              )}
            </ul>
            <button type="button" onClick={() => setSheet(false)} className="mt-3 h-12 w-full text-ash underline">Cancel</button>
          </div>
        </div>
      )}
    </main>
  );
}

function Finish({ init, slots, prs, onDone }: { init: WorkoutInit; slots: Slot[]; prs: string[]; onDone: () => void }) {
  const all = slots.flatMap((s) => s.rows.filter((r) => r.clientId));
  const late = localHour(new Date()) >= 21;
  const next = slots
    .filter((s) => s.rows.some((r) => r.clientId && !r.isMakeup))
    .map((s) => {
      const k = loggedKeyOf(s);
      const today: PastSession = { date: init.date, sets: s.rows.filter((r) => r.clientId && !r.isMakeup) };
      const t = targetFor(range(s), exercises[k], [...(init.history[k] ?? []), today]);
      return { name: exercises[shownKeyOf(s)].name, t };
    });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10">
      <h1 className="ink mt-4 text-[48px] text-bone">Session done</h1>
      {late && <p className="border-l-4 border-blood pl-3 text-bone">Late session. Protect bedtime.</p>}
      <div className="grid grid-cols-2 gap-3">
        <div className="slab p-4">
          <p className="head text-sm text-ash">Volume</p>
          <p className="num text-[34px] leading-none text-bone">{Math.round(volume(all)).toLocaleString()}</p>
          <p className="text-xs text-ash">lb moved</p>
        </div>
        <div className="slab p-4">
          <p className="head text-sm text-ash">Sets</p>
          <p className="num text-[34px] leading-none text-bone">{all.length}</p>
          <p className="text-xs text-ash">logged</p>
        </div>
      </div>
      <section className="slab-blood p-4">
        <h2 className="head flex items-center gap-2 text-[22px] text-bone">
          <Trophy size={22} strokeWidth={2.5} className="text-blood" aria-hidden /> PRs
        </h2>
        {prs.length ? (
          <ul className="num mt-2 space-y-1 text-bone">{prs.map((p) => <li key={p}>{p}</li>)}</ul>
        ) : (
          <p className="mt-2 text-ash">No PRs today. Banked the work anyway.</p>
        )}
      </section>
      <section className="slab p-4">
        <h2 className="head text-[22px] text-bone">Next time</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {next.map((n) => (
            <li key={n.name}>
              <span className="font-semibold text-bone">{n.name}.</span>{" "}
              <span className={n.t.kind === "add" ? "font-semibold text-bone" : "text-ash"}>{n.t.text}</span>
            </li>
          ))}
        </ul>
      </section>
      <button type="button" onClick={onDone} className="slam head h-16 w-full border-2 border-blood bg-blood text-[26px] text-bone shadow-[4px_4px_0_#000]">
        {COPY.workoutFinish}
      </button>
    </main>
  );
}
