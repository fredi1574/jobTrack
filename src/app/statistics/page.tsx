import StatisticsClient from "@/components/statistics/StatisticsClient";
import { getServerAuthSession } from "@/lib/auth";
import { getCurrentUserApplications } from "@/lib/data/queries";
import { redirect } from "next/navigation";

export default async function Statistics() {
  const session = await getServerAuthSession();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/statistics");
  }

  const applications = await getCurrentUserApplications();

  return <StatisticsClient initialApplications={applications} />;
}
