// Applies a portion level to the meal plan and cardio. Pure: plan config in,
// adjusted plan out. Levels stack: -2 includes -1, -3 includes -2.

import { levelPlusOneAddOn, mealSlots as baseSlots } from "@/plan/meals";
import type { CardioPrescription, MealOption, MealSlot, PortionLevel } from "@/plan/types";

export const MIN_LEVEL: PortionLevel = -3;
export const MAX_LEVEL: PortionLevel = 1;

export function clampLevel(n: number): PortionLevel {
  return Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.round(n))) as PortionLevel;
}

export interface AdjustedSlot extends MealSlot {
  /** Plain-English change from the base plan, if any. */
  adjustment?: string;
  /** Extra items added on top of whichever option is picked. */
  addOn?: { portions: string[]; note: string };
}

function halveStarch(option: MealOption): MealOption {
  if (!option.starchChoices) return option;
  return {
    ...option,
    starchChoices: option.starchChoices.map((s) => `Half: ${s}`),
    note: "Pick ONE starch, half portion.",
  };
}

export function mealsForLevel(
  level: PortionLevel,
  slots: MealSlot[] = baseSlots,
  dietBreak = false,
): AdjustedSlot[] {
  const out: AdjustedSlot[] = [];
  for (const slot of slots) {
    if (dietBreak && slot.key === "dinner") {
      out.push({ ...slot, adjustment: "Diet break week: add a second starch portion." });
      continue;
    }
    if (slot.key === "evening_snack" && level <= -1) continue;

    if (slot.key === "dinner" && level <= -2) {
      out.push({
        ...slot,
        options: slot.options.map(halveStarch),
        adjustment: "Starch cut to half (Level -2).",
      });
      continue;
    }

    if (slot.key === "post_workout" && level >= 1) {
      out.push({ ...slot, addOn: levelPlusOneAddOn, adjustment: "Level +1 add-on." });
      continue;
    }

    out.push({ ...slot });
  }
  return out;
}

/** Level -3 adds 10 minutes to every Stairmaster session. */
export function cardioForLevel(cardio: CardioPrescription, level: PortionLevel): CardioPrescription {
  if (level > -3 || cardio.kind !== "stairmaster" || cardio.minutes == null) return cardio;
  const minutes = cardio.minutes + 10;
  return { ...cardio, minutes, text: `Stairmaster ${minutes} min (+10, Level -3)` };
}

export function removedAtLevel(level: PortionLevel): string[] {
  const removed: string[] = [];
  if (level <= -1) removed.push("Evening snack removed.");
  return removed;
}
