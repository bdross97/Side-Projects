import { roundWeight } from "@/engine/baseline";
import { body, date, num, route } from "@/server/api";
import { upsertWeighIn } from "@/server/store";

export const POST = route(async (req) => {
  const b = await body(req);
  const weightLb = roundWeight(num(b.weightLb, "Weight", 100, 400));
  await upsertWeighIn(date(b.date), weightLb);
  return { ok: true, weightLb };
});
