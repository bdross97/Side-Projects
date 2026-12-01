import type { Exercise, MealOption, Prescription } from "@/plan/types";

export function formatRest(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatPrescription(p: Prescription, ex: Exercise): string {
  const range = p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}-${p.repMax}`;
  const unit = ex.timed ? " sec" : "";
  const side = ex.perSide ? " each side" : "";
  return `${p.sets} x ${range}${unit}${side}`;
}

export function formatProtein(p: MealOption["proteinG"]): string {
  return Array.isArray(p) ? `~${p[0]} to ${p[1]} g protein` : `~${p} g protein`;
}

export function formatLevel(level: number): string {
  return level > 0 ? `Level +${level}` : `Level ${level}`;
}
