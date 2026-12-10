import { Application } from "@prisma/client";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "../ui/chart";

const chartConfig = {
  count: {
    label: "Applications",
    color: "hsl(var(--chart-company))",
  },
} satisfies ChartConfig;

export default function ApplicationsByCompany({
  applications,
}: {
  applications: Application[];
}) {
  const chartData = useMemo(() => {
    const companyCounts = applications.reduce(
      (accumulator, { company }) => {
        const normalizedCompany = company.trim();
        if (normalizedCompany) {
          accumulator[normalizedCompany] =
            (accumulator[normalizedCompany] || 0) + 1;
        }
        return accumulator;
      },
      {} as Record<string, number>,
    );
    return Object.entries(companyCounts)
      .map(([company, count]) => ({
        company,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [applications]);

  if (chartData.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        No company data to display.
      </p>
    );
  }

  return (
    <ChartContainer
      id="applications-by-company-chart"
      config={chartConfig}
      className="h-[280px] w-full"
    >
      <BarChart
        accessibilityLayer
        data={chartData}
        layout="vertical"
        margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} />
        <XAxis type="number" allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="company"
          width={110}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: string) =>
            v.length > 15 ? `${v.slice(0, 14)}…` : v
          }
        />
        <ChartTooltip cursor={true} content={<ChartTooltipContent />} />
        <Bar dataKey="count" fill={chartConfig.count.color} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
