import SettingsClient from "@/components/settings/SettingsClient";
import { getServerAuthSession } from "@/lib/auth";
import { getCurrentUserAgentSettings } from "@/lib/data/queries";
import { redirect } from "next/navigation";

export default async function SettingsPage() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/settings");
  }

  const settings = await getCurrentUserAgentSettings();
  if (!settings) {
    redirect("/login?callbackUrl=/settings");
  }

  return <SettingsClient initialSettings={settings} />;
}
