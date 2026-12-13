import { generateChartDataByDate } from "@/lib/chart.utils";
import { Application } from "@prisma/client";
import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "../ui/chart";

const chartConfig = {
  count: {
    label: "Applications",
    color: "hsl(var(--chart-date))",
  },
} satisfies ChartConfig;

export default function ApplicationsByDate({
  applications,
}: {
  applications: Application[];
}) {
  const chartData = useMemo(() => {
    return generateChartDataByDate(applications);
  }, [applications]);

  if (chartData.length === 0) {
    return (
      <p className="text-muted-foreground py-16 text-center text-sm">
        No activity data in this range.
      </p>
    );
  }

  return (
    <ChartContainer
      id="applications-by-date-chart"
      config={chartConfig}
      className="h-[220px] w-full sm:h-[240px]"
    >
      <AreaChart
        data={chartData}
        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
      >
        <defs>
          <linearGradient id="fillCount" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="hsl(var(--chart-date))"
              stopOpacity={0.28}
            />
            <stop
              offset="100%"
              stopColor="hsl(var(--chart-date))"
              stopOpacity={0.02}
            />
          </linearGradient>
        </defs>
        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          strokeOpacity={0.35}
        />
        <XAxis
          dataKey="date"
          minTickGap={32}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip cursor={true} content={<ChartTooltipContent />} />
        <Area
          type="monotone"
          dataKey="count"
          fill="url(#fillCount)"
          stroke="var(--color-count)"
          strokeWidth={2}
          stackId="a"
        />
      </AreaChart>
    </ChartContainer>
  );
}
