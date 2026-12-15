import StatisticsClient from "@/components/statistics/StatisticsClient";
import { getServerAuthSession } from "@/lib/auth";
import {
  getCurrentUserApplications,
  getCurrentUserCurrency,
  getCurrentUserInterviewedApplicationIds,
} from "@/lib/data/queries";
import { redirect } from "next/navigation";

export default async function Statistics() {
  const session = await getServerAuthSession();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/statistics");
  }

  const [applications, interviewedIds, currency] = await Promise.all([
    getCurrentUserApplications(),
    getCurrentUserInterviewedApplicationIds(),
    getCurrentUserCurrency(),
  ]);

  return (
    <StatisticsClient
      initialApplications={applications}
      interviewedIds={interviewedIds}
      currency={currency}
    />
  );
}
