import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { toCsv } from "@/lib/csv";
import { BadRequest, route } from "@/server/api";

const TABLES = {
  weigh_ins: schema.weighIns,
  measurements: schema.measurements,
  photos: schema.photos,
  sessions: schema.sessions,
  set_logs: schema.setLogs,
  exercise_swaps: schema.exerciseSwaps,
  day_logs: schema.dayLogs,
  engine_state: schema.engineState,
  settings: schema.settings,
  meal_logs: schema.mealLogs,
  cardio_logs: schema.cardioLogs,
  session_edits: schema.sessionEdits,
} as const;
type TableName = keyof typeof TABLES;

/** ?format=json (everything) or ?format=csv&table=<name>. */
export const GET = route(async (req) => {
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "json";
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "json") {
    const out: Record<string, unknown[]> = {};
    for (const [name, table] of Object.entries(TABLES)) out[name] = await db().select().from(table);
    return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), ...out }, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="cut26-${stamp}.json"`,
      },
    });
  }
  if (format === "csv") {
    const name = url.searchParams.get("table") as TableName | null;
    if (!name || !(name in TABLES)) throw new BadRequest(`table must be one of ${Object.keys(TABLES).join(", ")}`);
    const rows = (await db().select().from(TABLES[name])) as Record<string, unknown>[];
    return new NextResponse(toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="cut26-${name}-${stamp}.csv"`,
      },
    });
  }
  throw new BadRequest("format must be json or csv");
});
