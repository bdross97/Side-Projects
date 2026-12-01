"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Big +/- stepper with a tappable number you can type into. */
export function Stepper({
  value,
  onChange,
  step,
  min = -Infinity,
  max = Infinity,
  decimals = 0,
  label,
  size = "md",
  suffix,
  trim = false,
}: {
  value: number | null;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  max?: number;
  decimals?: number;
  label: string;
  size?: "md" | "lg";
  suffix?: string;
  /** Drop ".0" on whole numbers. */
  trim?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, Number(n.toFixed(decimals))));
  const shown = value == null ? "--" : trim && Number.isInteger(value) ? String(value) : value.toFixed(decimals);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    const n = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(n)) onChange(clamp(n));
    setEditing(false);
  };

  const btn =
    "slam flex shrink-0 items-center justify-center border-2 border-edge bg-slab-2 text-bone active:bg-edge";
  const h = size === "lg" ? "h-16" : "h-14";
  const text = size === "lg" ? "text-[40px]" : "text-[28px]";

  return (
    <div className="flex items-stretch gap-1.5" role="group" aria-label={label}>
      <button type="button" className={`${btn} ${h} w-14`} aria-label={`${label} minus ${step}`} onClick={() => onChange(clamp((value ?? 0) - step))}>
        <Minus size={24} strokeWidth={3} aria-hidden />
      </button>
      {editing ? (
        <input
          ref={inputRef}
          inputMode="decimal"
          aria-label={label}
          className={`num ${h} ${text} min-w-0 flex-1 border-2 border-bone bg-void text-center text-bone outline-none`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
      ) : (
        <button
          type="button"
          aria-label={`${label}: ${shown}. Tap to type`}
          className={`num ${h} ${text} min-w-0 flex-1 border-2 border-edge bg-void text-center leading-none text-bone`}
          onClick={() => {
            setDraft(value == null ? "" : String(value));
            setEditing(true);
          }}
        >
          {shown}
          {suffix && <span className="ml-1 text-base text-ash">{suffix}</span>}
        </button>
      )}
      <button type="button" className={`${btn} ${h} w-14`} aria-label={`${label} plus ${step}`} onClick={() => onChange(clamp((value ?? 0) + step))}>
        <Plus size={24} strokeWidth={3} aria-hidden />
      </button>
    </div>
  );
}

/** Row of single-select chips, 48px tall. */
export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`slam head h-12 min-w-12 flex-1 border-2 px-2 text-lg ${
              on ? "border-bone bg-bone text-void" : "border-edge bg-slab-2 text-ash"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Tap-to-toggle checkbox row. */
export function Toggle({
  done,
  onToggle,
  children,
}: {
  done: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      onClick={onToggle}
      className="flex min-h-12 w-full items-center gap-3 text-left"
    >
      <span
        aria-hidden
        className={`flex h-8 w-8 shrink-0 items-center justify-center border-2 text-xl font-black ${
          done ? "border-acid bg-acid text-void" : "border-ash"
        }`}
      >
        {done ? "✓" : ""}
      </span>
      <span className={done ? "text-ash line-through" : "text-bone"}>{children}</span>
    </button>
  );
}

export function vibrate(pattern: number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let audio: AudioContext | null = null;
/** Call from a tap so iOS lets audio play later. */
export function primeAudio() {
  if (typeof window === "undefined") return;
  audio ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (audio.state === "suspended") void audio.resume();
}

/** Vibrate where supported (Android), beep everywhere (iPhone can't vibrate from the web). */
export function alarm(pattern: number[]) {
  vibrate(pattern);
  if (!audio) return;
  let t = audio.currentTime;
  pattern.forEach((ms, i) => {
    if (i % 2 === 0) {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.type = "square";
      o.frequency.value = 880;
      g.gain.value = 0.15;
      o.connect(g).connect(audio!.destination);
      o.start(t);
      o.stop(t + Math.min(ms, 400) / 1000);
    }
    t += ms / 1000;
  });
}
