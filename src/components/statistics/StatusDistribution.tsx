"use client";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Application } from "@prisma/client";
import { useMemo } from "react";
import { Cell, Pie, PieChart } from "recharts";

const chartConfig = {
  "To Apply": {
    label: "To Apply",
    color: "hsl(var(--chart-to-apply))",
  },
  Applied: {
    label: "Applied",
    color: "hsl(var(--chart-applied))",
  },
  Assessment: {
    label: "Assessment",
    color: "hsl(var(--chart-assessment))",
  },
  Interview: {
    label: "Interview",
    color: "hsl(var(--chart-interview))",
  },
  Offer: {
    label: "Offer",
    color: "hsl(var(--chart-offer))",
  },
  Rejected: {
    label: "Rejected",
    color: "hsl(var(--chart-rejected))",
  },
} satisfies ChartConfig;

const FALLBACK_COLOR = "hsl(215 16% 55%)";

function getStatusColor(status: string): string {
  const direct = chartConfig[status as keyof typeof chartConfig];
  if (direct?.color) return direct.color;

  const matchedKey = (
    Object.keys(chartConfig) as (keyof typeof chartConfig)[]
  ).find((key) => key.toLowerCase() === status.toLowerCase());
  return matchedKey ? chartConfig[matchedKey].color : FALLBACK_COLOR;
}

export default function StatusDistribution({
  applications,
}: {
  applications: Application[];
}) {
  const pieData = useMemo(() => {
    const statusCounts = applications.reduce(
      (acc, application) => {
        const status = application.status?.trim() || "Unknown";
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    return Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count,
    }));
  }, [applications]);

  if (pieData.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        No application data to display.
      </p>
    );
  }

  return (
    <ChartContainer
      id="status-chart"
      config={chartConfig}
      className="h-[260px] w-full sm:h-[300px]"
    >
      <PieChart>
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent hideLabel />}
        />
        <ChartLegend
          content={
            <ChartLegendContent
              nameKey="status"
              className="flex-wrap gap-x-3 gap-y-1.5"
            />
          }
        />
        <Pie
          data={pieData}
          nameKey="status"
          dataKey="count"
          innerRadius="22%"
          outerRadius="75%"
          isAnimationActive={true}
        >
          {pieData.map((entry) => (
            <Cell
              key={`cell-${entry.status}`}
              fill={getStatusColor(entry.status)}
            />
          ))}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}
