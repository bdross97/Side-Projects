import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { PageHeader, Screen } from "@/components/ui";
import { COPY } from "@/lib/copy";
import { formatShort, isIsoDate, planDate, weekdayOf } from "@/lib/time";
import { getSettings, photosFor } from "@/server/store";
import { CheckinClient } from "./CheckinClient";

export const metadata = { title: "Check-in | Iron Penance" };

export default async function CheckinPage({ searchParams }: PageProps<"/checkin">) {
  const sp = await searchParams;
  const date = typeof sp.date === "string" && isIsoDate(sp.date) ? sp.date : planDate(new Date());
  const photosOnly = sp.photos === "1";
  const settings = await getSettings();
  const [ghosts, today, m] = await Promise.all([
    photosFor(settings.start_date),
    photosFor(date),
    db().select().from(schema.measurements).where(eq(schema.measurements.date, date)),
  ]);
  const id = (list: typeof ghosts, a: string) => list.find((p) => p.angle === a)?.id ?? null;

  return (
    <Screen active="/">
      <PageHeader
        title={photosOnly ? "Day 1" : COPY.checkin.title}
        sub={photosOnly ? "Front, side, back. These are the before." : COPY.checkin.sub}
        kicker={formatShort(date)}
      />
      <CheckinClient
        date={date}
        photosOnly={photosOnly}
        isSunday={weekdayOf(date) === "sun"}
        isDay1={date === settings.start_date}
        ghosts={{ front: id(ghosts, "front"), side: id(ghosts, "side"), back: id(ghosts, "back") }}
        existing={{ front: id(today, "front"), side: id(today, "side"), back: id(today, "back") }}
        measurement={m[0] ?? null}
        startWaist={settings.start_waist_in}
      />
    </Screen>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
