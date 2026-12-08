import { desc, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { PageHeader, Screen } from "@/components/ui";
import { formatShort, isIsoDate, localHour, planDate } from "@/lib/time";
import { getSettings } from "@/server/store";
import { TapeClient } from "./TapeClient";

export const metadata = { title: "Tape | Iron Penance" };

export default async function TapePage({ searchParams }: PageProps<"/tape">) {
  const sp = await searchParams;
  const today = planDate(new Date());
  const date = typeof sp.date === "string" && isIsoDate(sp.date) && sp.date <= today ? sp.date : today;
  const [settings, existing, last] = await Promise.all([
    getSettings(),
    db().select().from(schema.measurements).where(eq(schema.measurements.date, date)),
    db()
      .select({ date: schema.measurements.date, waistIn: schema.measurements.waistIn })
      .from(schema.measurements)
      .where(isNotNull(schema.measurements.waistIn))
      .orderBy(desc(schema.measurements.date))
      .limit(1),
  ]);
  const m = existing[0] ?? null;

  return (
    <Screen active="/progress">
      <PageHeader title="Tape" sub="Optional. Log it whenever you want more data." kicker={formatShort(date)} />
      <TapeClient
        key={date}
        date={date}
        today={today}
        existing={m}
        last={last[0] ? { date: last[0].date, waistIn: last[0].waistIn! } : null}
        startWaist={settings.start_waist_in}
        suggestFed={date === today && localHour(new Date()) >= 11}
      />
    </Screen>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
