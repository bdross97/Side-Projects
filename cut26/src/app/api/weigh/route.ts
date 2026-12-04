import { roundWeight } from "@/engine/baseline";
import { BadRequest, body, date, num, route } from "@/server/api";
import { upsertWeighIn } from "@/server/store";

/** { date, weightLb, fasted, weighedAt? (epoch ms), timeSource?, prevFasted? } */
export const POST = route(async (req) => {
  const b = await body(req);
  const weightLb = roundWeight(num(b.weightLb, "Weight", 100, 400));
  if (b.fasted !== undefined && typeof b.fasted !== "boolean") throw new BadRequest("fasted must be true or false");
  const weighedAt = b.weighedAt == null ? new Date() : new Date(num(b.weighedAt, "weighedAt", 0, 1e14));
  await upsertWeighIn(date(b.date), weightLb, {
    fasted: b.fasted !== false,
    weighedAt,
    timeSource: b.timeSource === "manual" ? "manual" : "tap",
    prevFasted: typeof b.prevFasted === "boolean" ? b.prevFasted : undefined,
  });
  return { ok: true, weightLb };
});
