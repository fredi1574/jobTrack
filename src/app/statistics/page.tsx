import StatisticsClient from "@/components/statistics/StatisticsClient";
import { getServerAuthSession } from "@/lib/auth";
import {
  getCurrentUserApplications,
  getCurrentUserInterviewedApplicationIds,
} from "@/lib/data/queries";
import { redirect } from "next/navigation";

export default async function Statistics() {
  const session = await getServerAuthSession();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/statistics");
  }

  const [applications, interviewedIds] = await Promise.all([
    getCurrentUserApplications(),
    getCurrentUserInterviewedApplicationIds(),
  ]);

  return (
    <StatisticsClient
      initialApplications={applications}
      interviewedIds={interviewedIds}
    />
  );
}
