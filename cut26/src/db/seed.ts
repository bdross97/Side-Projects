// Seeds settings, the exercise catalog, and the Week 1 engine state from the
// plan config. Safe to re-run: settings you've edited in the app are kept,
// the catalog is upserted.
//
//   npm run db:seed

import "dotenv/config";
import { sql } from "drizzle-orm";
import { baseline } from "@/plan/baseline";
import { dailyTargets } from "@/plan/schedule";
import { exercises } from "@/plan/workouts";
import { mondayOf } from "@/lib/time";
import { db, schema } from "./index";
import { settingDefaults } from "@/lib/settings";

async function main() {
  const d = db();

  const settingRows = Object.entries(settingDefaults).map(([key, value]) => ({ key, value }));
  await d.insert(schema.settings).values(settingRows).onConflictDoNothing();

  const catalogRows = Object.values(exercises).map((e) => ({
    key: e.key,
    name: e.name,
    primaryMuscles: e.primary,
    secondaryMuscles: e.secondary,
  }));
  await d
    .insert(schema.exerciseCatalog)
    .values(catalogRows)
    .onConflictDoUpdate({
      target: schema.exerciseCatalog.key,
      set: {
        name: sql`excluded.name`,
        primaryMuscles: sql`excluded.primary_muscles`,
        secondaryMuscles: sql`excluded.secondary_muscles`,
      },
    });

  await d
    .insert(schema.engineState)
    .values({
      weekStart: mondayOf(baseline.startDate),
      portionLevel: 0,
      decision: "seed",
      reasonText: "Starting at Level 0, the base plan. First real decision is the Week 3 check-in.",
    })
    .onConflictDoNothing();

  console.log(
    `Seeded ${settingRows.length} settings, ${catalogRows.length} exercises, Week 1 engine state. Gym time ${dailyTargets.weekdayGymTime}.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
