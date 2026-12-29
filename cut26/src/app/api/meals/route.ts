import { mealSlots } from "@/plan/meals";
import { BadRequest, body, date, num, route, str } from "@/server/api";
import { adjustPancakeStock, deleteMeal, getMeal, setMealTime, upsertMeal } from "@/server/store";

const SLOTS = new Set(mealSlots.map((s) => s.key));
const slotOf = (v: unknown) => {
  const s = str(v, "slot", 40);
  if (!SLOTS.has(s as never)) throw new BadRequest("Unknown meal slot");
  return s;
};

/** Check a meal off: { date, slot, optionKey | null, customText?, proteinG, eatenAt (epoch ms, the tap) }. */
export const POST = route(async (req) => {
  const b = await body(req);
  const optionKey = b.optionKey == null ? null : str(b.optionKey, "optionKey", 64);
  const customText = typeof b.customText === "string" ? b.customText.slice(0, 200) : null;
  if (!optionKey && !customText) throw new BadRequest("Pick an option or describe it");
  const d = date(b.date);
  const slot = slotOf(b.slot);
  const prev = await getMeal(d, slot);
  await upsertMeal(d, slot, {
    optionKey,
    customText,
    proteinG: num(b.proteinG, "Protein", 0, 300),
    eatenAt: new Date(b.eatenAt == null ? Date.now() : num(b.eatenAt, "eatenAt", 0, 1e14)),
    eatenAtSource: b.eatenAtSource === "manual" ? "manual" : "tap",
  });
  const pancakeStock = await adjustPancakeStock(prev, { slot, optionKey });
  return { ok: true, pancakeStock };
});

/** Correct the time: { date, slot, eatenAt }. */
export const PATCH = route(async (req) => {
  const b = await body(req);
  await setMealTime(date(b.date), slotOf(b.slot), new Date(num(b.eatenAt, "eatenAt", 0, 1e14)));
  return { ok: true };
});

/** Uncheck: { date, slot }. */
export const DELETE = route(async (req) => {
  const b = await body(req);
  const d = date(b.date);
  const slot = slotOf(b.slot);
  const prev = await getMeal(d, slot);
  await deleteMeal(d, slot);
  const pancakeStock = await adjustPancakeStock(prev, null);
  return { ok: true, pancakeStock };
});
