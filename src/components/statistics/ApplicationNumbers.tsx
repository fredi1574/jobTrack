import {
  POSSIBLE_APPLICATION_STATUSES,
  STATUS_CARD_COLORS,
  STATUS_ICONS,
} from "@/lib/constants";
import { Application } from "@prisma/client";
import { FileStack } from "lucide-react";
import StatisticCard from "./StatisticCard";

const statusesToDisplay = ["Total", ...POSSIBLE_APPLICATION_STATUSES];

export default function ApplicationNumbers({
  applications,
}: {
  applications: Application[];
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4 lg:grid-cols-7">
      {statusesToDisplay.map((status) => (
        <StatisticCard
          key={status}
          applications={applications}
          status={status}
          className={status === "Total" ? "col-span-2 md:col-span-1" : undefined}
          icon={
            status === "Total" ? (
              <FileStack className="size-4" />
            ) : (
              STATUS_ICONS[status.toLowerCase()]
            )
          }
          color={STATUS_CARD_COLORS[status.toLowerCase()]}
        />
      ))}
    </div>
  );
}
