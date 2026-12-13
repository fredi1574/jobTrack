import SettingsClient from "@/components/settings/SettingsClient";
import { getServerAuthSession } from "@/lib/auth";
import { getCurrentUserAgentSettings } from "@/lib/data/queries";
import { redirect } from "next/navigation";
import { Suspense } from "react";

interface SettingsPageProps {
  searchParams: Promise<{ section?: string }>;
}

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/settings");
  }

  const [settings, resolvedParams] = await Promise.all([
    getCurrentUserAgentSettings(),
    searchParams,
  ]);
  if (!settings) {
    redirect("/login?callbackUrl=/settings");
  }

  return (
    <Suspense fallback={null}>
      <SettingsClient
        initialSettings={settings}
        initialSection={resolvedParams?.section}
      />
    </Suspense>
  );
}
