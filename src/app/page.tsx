import DashboardClient from "@/components/DashboardClient";
import LandingPage from "@/components/landing/LandingPage";
import { getServerAuthSession } from "@/lib/auth";
import { getCurrentUserApplications } from "@/lib/data/queries";

export default async function HomePage() {
  const session = await getServerAuthSession();

  if (session?.user?.id) {
    const applications = await getCurrentUserApplications();
    return <DashboardClient initialApplications={applications} />;
  }

  return <LandingPage />;
}
