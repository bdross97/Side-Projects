import { PageHeader, Screen } from "@/components/ui";
import { COPY } from "@/lib/copy";
import { getProgress } from "@/server/progress";
import { ProgressCharts } from "./ProgressCharts";

export const metadata = { title: "Progress | Iron Penance" };

export default async function ProgressPage() {
  const data = await getProgress();
  return (
    <Screen active="/progress">
      <PageHeader title={COPY.progress.title} sub={COPY.progress.sub} />
      <ProgressCharts data={data} />
    </Screen>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
