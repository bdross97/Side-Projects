import { PageHeader, Screen } from "@/components/ui";
import { COPY } from "@/lib/copy";
import { getSettings } from "@/server/store";
import { SettingsClient } from "./SettingsClient";

export const metadata = { title: "Settings | Iron Penance" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <Screen active="/settings">
      <PageHeader title={COPY.settings.title} sub={COPY.settings.sub} />
      <SettingsClient initial={settings} />
    </Screen>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
