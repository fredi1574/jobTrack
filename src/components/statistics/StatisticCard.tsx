import { cn } from "@/lib/utils";
import { Application } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

const getNumberOfStatus = (applications: Application[], status: string) => {
  if (status === "Total") {
    return applications.length;
  }

  return applications.filter((application) => application.status === status)
    .length;
};

export default function StatisticCard({
  applications,
  status,
  icon,
  color,
  className,
}: {
  applications: Application[];
  status: string;
  icon: React.ReactNode;
  color: string;
  className?: string;
}) {
  return (
    <Card className={cn("gap-2 py-3.5 sm:py-4", color, className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
        <CardTitle className="truncate text-xs font-medium sm:text-sm">
          {status}
        </CardTitle>
        <span className="shrink-0">{icon}</span>
      </CardHeader>
      <CardContent className="px-4">
        <div className="text-center text-2xl font-bold tabular-nums sm:text-3xl">
          {getNumberOfStatus(applications, status)}
        </div>
      </CardContent>
    </Card>
  );
}
