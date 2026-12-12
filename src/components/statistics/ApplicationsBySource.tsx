"use client";

import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

interface ApplicationsBySourceProps {
  data: { source: string; count: number }[];
}

const chartConfig = {
  count: {
    label: "Applications",
    color: "hsl(var(--chart-source))",
  },
} satisfies ChartConfig;

export function ApplicationsBySource({ data }: ApplicationsBySourceProps) {
  const isMobile = useMediaQuery("(max-width: 639px)");
  const maxLabelChars = isMobile ? 11 : 15;
  const topData = data.slice(0, 10);

  if (topData.length === 0) {
    return (
      <p className="text-muted-foreground py-12 text-center text-sm">
        No source data to display.
      </p>
    );
  }

  return (
    <ChartContainer config={chartConfig} className="h-[280px] w-full">
      <BarChart
        accessibilityLayer
        data={topData}
        layout="vertical"
        margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
      >
        <CartesianGrid horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
        <YAxis
          type="category"
          dataKey="source"
          width={isMobile ? 84 : 110}
          tick={{ fontSize: isMobile ? 11 : 12 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: string) =>
            v.length > maxLabelChars ? `${v.slice(0, maxLabelChars - 1)}…` : v
          }
        />
        <ChartTooltip cursor={true} content={<ChartTooltipContent />} />
        <Bar dataKey="count" fill={chartConfig.count.color} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
