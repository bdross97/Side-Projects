import { PageHeader, Screen } from "@/components/ui";
import { planDate } from "@/lib/time";
import { getDayLogs } from "@/server/store";
import { TimerClient } from "./TimerClient";

export const metadata = { title: "Timer | Iron Penance" };

export default async function TimerPage() {
  const date = planDate(new Date());
  const [log] = await getDayLogs(date, date);
  return (
    <Screen active="/">
      <PageHeader title="Heat & Ice" sub="Sweat it out. End on cold." />
      <TimerClient
        date={date}
        logged={{ sauna: log?.saunaMin ?? 0, plunge: log?.plungeMin ?? 0, rounds: log?.contrastRounds ?? 0 }}
      />
    </Screen>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
