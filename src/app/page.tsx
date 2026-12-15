import DashboardClient from "@/components/DashboardClient";
import LandingPage from "@/components/landing/LandingPage";
import { getServerAuthSession } from "@/lib/auth";
import {
  getCurrentUserApplications,
  getCurrentUserCurrency,
} from "@/lib/data/queries";

export default async function HomePage() {
  const session = await getServerAuthSession();

  if (session?.user?.id) {
    const [applications, currency] = await Promise.all([
      getCurrentUserApplications(),
      getCurrentUserCurrency(),
    ]);
    return (
      <DashboardClient
        initialApplications={applications}
        currency={currency}
      />
    );
  }

  return <LandingPage />;
}
