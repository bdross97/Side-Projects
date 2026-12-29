// Pancake stock: a running count of batch servings. A full stack uses 1,
// the snack portion 0.5. Pure, so the meals API and tests share it.

import { mealSlots, PANCAKE_BATCH_SERVINGS } from "@/plan/meals";

/** Servings a logged meal takes from stock. 0 for anything that isn't pancakes. */
export function pancakeServings(slot: string, optionKey: string | null | undefined, slots = mealSlots): number {
  if (!optionKey) return 0;
  const o = slots.find((s) => s.key === slot)?.options.find((x) => x.key === optionKey);
  return o?.stock?.key === "pancakes" ? o.stock.servings : 0;
}

const half = (n: number) => Math.round(n * 2) / 2;

/**
 * Stock after a meal slot changes from `prev` to `next` (either can be none).
 * Logging takes servings out, unlogging or switching away puts them back.
 * Never below 0. Replaying the same change is a no-op.
 */
export function nextPancakeStock(
  stock: number,
  prev: { slot: string; optionKey: string | null } | null,
  next: { slot: string; optionKey: string | null } | null,
): number {
  const back = prev ? pancakeServings(prev.slot, prev.optionKey) : 0;
  const out = next ? pancakeServings(next.slot, next.optionKey) : 0;
  return Math.max(0, half(stock + back - out));
}

/** Checking the batch off in Sunday prep resets stock to a full batch. */
export const batchStock = () => PANCAKE_BATCH_SERVINGS;

export function stockLabel(stock: number): string {
  if (stock <= 0) return "Out. Make a batch Sunday";
  return `Pancakes left: ${stock} serving${stock === 1 ? "" : "s"}`;
}
