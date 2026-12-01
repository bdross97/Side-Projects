"use client";

import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Chips, alarm, primeAudio } from "@/components/controls";
import { buildPhases, tally, type Phase, type ProtocolMode } from "@/engine/protocol";
import { send } from "@/lib/offline";
import { contrastProtocol, sauna } from "@/plan/recovery";

const LABEL: Record<Phase["kind"], string> = { sauna: "Sauna", plunge: "Cold plunge", rest: "Rest" };
const TRANSITION = [500, 150, 500];
const nowMs = () => Date.now();

export function TimerClient({ date, logged }: { date: string; logged: { sauna: number; plunge: number; rounds: number } }) {
  const router = useRouter();
  const [mode, setMode] = useState<ProtocolMode>("contrast");
  const [minutes, setMinutes] = useState(15);
  const [phases, setPhases] = useState<Phase[]>(() => buildPhases("contrast", 15));
  const [i, setI] = useState(0);
  const [done, setDone] = useState<number[]>([]);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(phases[0].sec);
  const [buzz, setBuzz] = useState(true);
  const [flash, setFlash] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);
  const running = endsAt != null;
  const finished = i >= phases.length;

  function reset(m: ProtocolMode, mins: number) {
    const p = buildPhases(m, mins);
    setPhases(p);
    setI(0);
    setDone([]);
    setEndsAt(null);
    setLeft(p[0].sec);
    setSaved(null);
  }

  // Tick. Advances phases with an alarm at every transition.
  useEffect(() => {
    if (endsAt == null) return;
    const t = setInterval(() => {
      const rem = Math.max(0, Math.ceil((endsAt - nowMs()) / 1000));
      setLeft(rem);
      if (rem > 0) return;
      if (buzz) alarm(TRANSITION);
      setFlash(true);
      setTimeout(() => setFlash(false), 900);
      setDone((d) => {
        const n = [...d];
        n[i] = phases[i].sec;
        return n;
      });
      const next = i + 1;
      setI(next);
      if (next < phases.length) {
        setEndsAt(nowMs() + phases[next].sec * 1000);
        setLeft(phases[next].sec);
      } else {
        setEndsAt(null);
      }
    }, 250);
    return () => clearInterval(t);
  }, [endsAt, i, phases, buzz]);

  // Keep the screen on while running.
  useEffect(() => {
    if (!running) return;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock.current = l)).catch(() => {});
    return () => {
      void lock.current?.release().catch(() => {});
      lock.current = null;
    };
  }, [running]);

  function toggle() {
    primeAudio();
    if (running) {
      setEndsAt(null); // pause, `left` keeps the remainder
    } else if (!finished) {
      setEndsAt(nowMs() + left * 1000);
    }
  }

  function skipPhase() {
    if (finished) return;
    setDone((d) => {
      const n = [...d];
      n[i] = phases[i].sec - left;
      return n;
    });
    const next = i + 1;
    setI(next);
    if (next < phases.length) {
      setLeft(phases[next].sec);
      if (running) setEndsAt(nowMs() + phases[next].sec * 1000);
    } else setEndsAt(null);
  }

  async function log() {
    const partial = [...done];
    if (!finished) partial[i] = phases[i].sec - left;
    const t = tally(phases, partial);
    const res = await send("/api/day", "PATCH", {
      date,
      saunaMin: logged.sauna + t.sauna,
      plungeMin: logged.plunge + t.plunge,
      contrastRounds: Math.max(logged.rounds, t.rounds),
    });
    // Start fresh so a second tap can't double-count.
    if (res.ok) {
      reset(mode, minutes);
      router.refresh();
    }
    setSaved(res.ok ? `Logged ${t.sauna} min sauna, ${t.plunge} min plunge${t.rounds ? `, ${t.rounds} rounds` : ""}.` : (res.error ?? "Couldn't save."));
  }

  const cur = phases[Math.min(i, phases.length - 1)];
  const rounds = mode === "contrast" ? contrastProtocol.rounds : 1;

  return (
    <>
      <Chips
        label="Protocol"
        value={mode}
        onChange={(m) => {
          setMode(m);
          const mins = m === "plunge" ? 2 : m === "sauna" ? 15 : 0;
          setMinutes(mins);
          reset(m, mins);
        }}
        options={[
          { value: "contrast", label: "Contrast" },
          { value: "sauna", label: "Sauna" },
          { value: "plunge", label: "Plunge" },
        ]}
      />
      {mode !== "contrast" && !running && i === 0 && (
        <Chips
          label="Minutes"
          value={minutes}
          onChange={(m) => {
            setMinutes(m);
            reset(mode, m);
          }}
          options={(mode === "sauna" ? [15, 18, 20] : [2, 3]).map((n) => ({ value: n, label: `${n} min` }))}
        />
      )}

      <section className={`${cur.kind === "plunge" ? "slab" : "slab-blood"} p-5 text-center ${flash ? "pr-hit" : ""}`} aria-live="polite">
        <p className="head text-[28px] text-bone">{finished ? "Done. Ended on cold." : LABEL[cur.kind]}</p>
        <p className="num text-[96px] leading-none text-bone" role="timer">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </p>
        <p className="num mt-2 text-xl text-ash">
          Round {Math.min(cur.round, rounds)} / {rounds}
        </p>
        {cur.kind === "plunge" && !finished && <p className="mt-1 text-sm text-ash">{contrastProtocol.plungeTempF[0]} to {contrastProtocol.plungeTempF[1]} F. Breathe slow.</p>}
        {cur.kind === "sauna" && !finished && <p className="mt-1 text-sm text-ash">{sauna.tempF[0]} to {sauna.tempF[1]} F.</p>}
      </section>

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={toggle} disabled={finished} className="slam head col-span-1 flex h-16 items-center justify-center gap-1 border-2 border-blood bg-blood text-xl text-bone disabled:opacity-40">
          {running ? <Pause size={24} strokeWidth={2.5} aria-hidden /> : <Play size={24} strokeWidth={2.5} aria-hidden />}
          {running ? "Pause" : i === 0 && left === phases[0].sec ? "Start" : "Go"}
        </button>
        <button type="button" onClick={skipPhase} disabled={finished} className="slam head flex h-16 items-center justify-center gap-1 border-2 border-edge bg-slab-2 text-xl text-bone disabled:opacity-40">
          <SkipForward size={22} strokeWidth={2.5} aria-hidden /> Next
        </button>
        <button type="button" onClick={() => reset(mode, minutes)} className="slam head flex h-16 items-center justify-center gap-1 border-2 border-edge bg-slab-2 text-xl text-bone">
          <RotateCcw size={22} strokeWidth={2.5} aria-hidden /> Reset
        </button>
      </div>

      <label className="flex min-h-12 items-center gap-3 text-bone">
        <input type="checkbox" checked={buzz} onChange={(e) => setBuzz(e.target.checked)} className="h-6 w-6 accent-[#C1121F]" />
        Buzz and beep at each switch
      </label>

      <button type="button" onClick={log} className="slam head h-16 w-full border-2 border-bone bg-bone text-[22px] text-void">
        Save
      </button>
      {saved && <p role="status" className="border-l-4 border-blood pl-3 text-bone">{saved}</p>}
      <p className="text-sm text-ash">
        Already today: sauna {logged.sauna} min, plunge {logged.plunge} min. {sauna.text}
      </p>
      <Link href="/" className="head flex min-h-12 items-center justify-center text-ash underline">Back to today</Link>
    </>
  );
}
