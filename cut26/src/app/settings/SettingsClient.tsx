"use client";

import { Download, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Chips, Stepper } from "@/components/controls";
import type { Settings } from "@/lib/settings";
import { send } from "@/lib/offline";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="slab space-y-4 p-4">
      <h2 className="head text-[22px] text-bone">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="head mb-1 text-base text-ash">{label}</p>
      {children}
      {hint && <p className="mt-1 text-xs text-ash">{hint}</p>}
    </div>
  );
}

const input = "num h-14 w-full border-2 border-edge bg-void px-3 text-xl text-bone outline-none focus:border-bone";
const TABLES = ["weigh_ins", "measurements", "meal_logs", "cardio_logs", "sessions", "set_logs", "session_edits", "exercise_swaps", "day_logs", "engine_state", "photos", "settings"];

export function SettingsClient({ initial }: { initial: Settings }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dirty = (Object.keys(s) as (keyof Settings)[]).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(initial[k]));

  async function save() {
    setBusy(true);
    const patch = Object.fromEntries(dirty.map((k) => [k, s[k]]));
    const res = await send("/api/settings", "PATCH", patch, { queue: false });
    setBusy(false);
    setMsg(res.ok ? "Saved. Milestones and targets updated. Logs untouched." : (res.error ?? "Couldn't save."));
    if (res.ok) router.refresh();
  }

  return (
    <>
      <Section title="Baseline">
        <Field label="Start date (Day 1)" hint="Week 1 is the Mon to Sun week holding this date.">
          <input type="date" className={input} value={s.start_date} onChange={(e) => e.target.value && setS({ ...s, start_date: e.target.value })} />
        </Field>
        <Field label="Start weight (lb)" hint="Every weight goal is computed from this.">
          <Stepper label="Start weight" value={s.start_weight_lb} onChange={(v) => setS({ ...s, start_weight_lb: Math.round(v * 10) / 10 })} step={0.2} decimals={1} min={150} max={300} />
        </Field>
        <Field label="Start waist (in)">
          <Stepper label="Start waist" value={s.start_waist_in} onChange={(v) => setS({ ...s, start_waist_in: Math.round(v * 4) / 4 })} step={0.25} decimals={2} min={25} max={60} />
        </Field>
      </Section>

      <Section title="Portions">
        <Field label="Level" hint="Auto lets the Sunday check-in decide. Pick one to override it.">
          <Chips
            label="Portion level"
            value={s.portion_level_override == null ? "auto" : String(s.portion_level_override)}
            onChange={(v) => setS({ ...s, portion_level_override: v === "auto" ? null : (Number(v) as Settings["portion_level_override"]) })}
            options={[
              { value: "auto", label: "Auto" },
              { value: "1", label: "+1" },
              { value: "0", label: "0" },
              { value: "-1", label: "-1" },
              { value: "-2", label: "-2" },
              { value: "-3", label: "-3" },
            ]}
          />
        </Field>
      </Section>

      <Section title="Targets">
        <Field label="Daily protein (g)" hint="The day planner works toward this.">
          <Stepper label="Protein target" value={s.protein_target_g} onChange={(v) => setS({ ...s, protein_target_g: Math.round(v) })} step={5} min={80} max={350} />
        </Field>
        <Field label="Pancake stock (servings)" hint="Checking off the Sunday batch sets this to 7. Each full stack takes 1, a snack 0.5.">
          <Stepper label="Pancake stock" value={s.pancake_stock} onChange={(v) => setS({ ...s, pancake_stock: Math.max(0, Math.round(v * 2) / 2) })} step={0.5} decimals={1} min={0} max={50} />
        </Field>
        <Field label="Fed weigh-in offset (lb)" hint="A fed-only reading is lowered by this, at half weight, in the trend.">
          <Stepper label="Fed offset" value={s.fed_offset_lb} onChange={(v) => setS({ ...s, fed_offset_lb: Math.round(v * 10) / 10 })} step={0.5} decimals={1} min={0} max={5} />
        </Field>
      </Section>

      <Section title="Schedule">
        <Field label="Weekday gym time" hint="A default, not a rule. The day re-plans around when you actually train.">
          <input type="time" className={input} value={s.weekday_gym_time} onChange={(e) => setS({ ...s, weekday_gym_time: e.target.value })} />
        </Field>
        <Field label="Lights out">
          <input type="time" className={input} value={s.lights_out} onChange={(e) => setS({ ...s, lights_out: e.target.value })} />
        </Field>
        <Field label="Daily steps">
          <Stepper label="Step target" value={s.step_target} onChange={(v) => setS({ ...s, step_target: v })} step={500} min={0} max={50000} />
        </Field>
        <p className="text-xs text-ash">Which day gets which session lives in src/plan/schedule.ts.</p>
      </Section>

      <div className="sticky bottom-20 z-10">
        <button
          type="button"
          disabled={busy || dirty.length === 0}
          onClick={save}
          className="slam head h-16 w-full border-2 border-blood bg-blood text-[24px] text-bone shadow-[4px_4px_0_#000] disabled:border-edge disabled:bg-slab-2 disabled:text-ash"
        >
          {busy ? "Saving..." : dirty.length ? `Save (${dirty.length})` : "Saved"}
        </button>
      </div>
      {msg && <p role="status" className="border-l-4 border-blood pl-3 text-bone">{msg}</p>}

      <Section title="Export">
        <a href="/api/export?format=json" className="slam head flex h-14 items-center justify-center gap-2 border-2 border-bone text-xl text-bone">
          <Download size={22} strokeWidth={2.5} aria-hidden /> Everything (JSON)
        </a>
        <div className="grid grid-cols-2 gap-2">
          {TABLES.map((t) => (
            <a key={t} href={`/api/export?format=csv&table=${t}`} className="num flex min-h-12 items-center justify-center border-2 border-edge bg-slab-2 px-2 text-center text-sm text-bone">
              {t}.csv
            </a>
          ))}
        </div>
      </Section>

      <form action="/api/logout" method="post">
        <button type="submit" className="slam head flex h-14 w-full items-center justify-center gap-2 border-2 border-edge bg-slab-2 text-xl text-ash">
          <LogOut size={22} strokeWidth={2.5} aria-hidden /> Log out
        </button>
      </form>
    </>
  );
}
