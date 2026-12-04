import { checkBaseline, planBaseline, roundWaist, roundWeight } from "@/engine/baseline";
import { localHour, mondayOf, planDate } from "@/lib/time";
import { BadRequest, body, num, route } from "@/server/api";
import { getSettings, setSettings, upsertEngineRow, upsertMeasurement, upsertWeighIn, engineRowFor } from "@/server/store";

/** Day 1: save weight + waist as the first logs and set the start date. */
export const POST = route(async (req) => {
  const b = await body(req);
  const weightLb = roundWeight(num(b.weightLb, "Weight", 150, 300));
  const waistIn = roundWaist(num(b.waistIn, "Waist", 25, 60));
  if (checkBaseline(weightLb, waistIn).errors.length) throw new BadRequest("Check the numbers");

  const settings = await getSettings();
  if (settings.start_weight_lb != null && b.force !== true) {
    throw new BadRequest("Baseline already saved. Edit it in Settings.");
  }
  const now = new Date();
  const plan = planBaseline(planDate(now), localHour(now), settings.start_date);
  const choice = plan.auto ?? plan.choices.find((c) => c.key === b.choice);
  if (!choice) throw new BadRequest("Pick when Day 1 is");

  if (choice.key === "tomorrow") {
    await setSettings({ start_date: choice.startDate });
    await ensureSeedRow(choice.startDate);
    return { saved: false, startDate: choice.startDate };
  }

  await upsertWeighIn(choice.date, weightLb, { note: "Baseline", fasted: true });
  await upsertMeasurement(choice.date, { waistIn, fasted: true, measuredAt: new Date() });
  await setSettings({ start_date: choice.startDate, start_weight_lb: weightLb, start_waist_in: waistIn });
  await ensureSeedRow(choice.startDate);
  return { saved: true, date: choice.date, startDate: choice.startDate };
});

async function ensureSeedRow(start: string) {
  const row = await engineRowFor(start);
  if (!row) {
    await upsertEngineRow({
      weekStart: mondayOf(start),
      portionLevel: 0,
      decision: "seed",
      reasonText: "Starting at Level 0, the base plan. First real decision is the Week 3 check-in.",
    });
  }
}
