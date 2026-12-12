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

  return (
    <ChartContainer
      id="applications-by-date-chart"
      config={chartConfig}
      className="h-[240px] w-full sm:h-[300px]"
    >
      <AreaChart
        data={chartData}
        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
      >
        <defs>
          <linearGradient id="fillCount" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="hsl(var(--chart-date))"
              stopOpacity={1}
            />
            <stop
              offset="95%"
              stopColor="hsl(var(--chart-date))"
              stopOpacity={0.1}
            />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          minTickGap={28}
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
          stackId="a"
        />
      </AreaChart>
    </ChartContainer>
  );
}
