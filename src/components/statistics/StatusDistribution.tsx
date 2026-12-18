"use client";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Application } from "@prisma/client";
import { useMemo } from "react";
import { Cell, Label, Pie, PieChart } from "recharts";

const chartConfig = {
  "to-apply": {
    label: "To Apply",
    color: "hsl(var(--chart-to-apply))",
  },
  applied: {
    label: "Applied",
    color: "hsl(var(--chart-applied))",
  },
  assessment: {
    label: "Assessment",
    color: "hsl(var(--chart-assessment))",
  },
  interview: {
    label: "Interview",
    color: "hsl(var(--chart-interview))",
  },
  offer: {
    label: "Offer",
    color: "hsl(var(--chart-offer))",
  },
  rejected: {
    label: "Rejected",
    color: "hsl(var(--chart-rejected))",
  },
} satisfies ChartConfig;

const FALLBACK_COLOR = "hsl(215 16% 55%)";

function getStatusConfigKey(status: string): string {
  const slug = status.trim().toLowerCase().replace(/\s+/g, "-");
  return slug in chartConfig ? slug : status;
}

function getStatusColor(status: string): string {
  const key = getStatusConfigKey(status);
  const matched = chartConfig[key as keyof typeof chartConfig];
  return matched?.color ?? FALLBACK_COLOR;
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

    return Object.entries(statusCounts)
      .map(([status, count]) => ({
        status,
        statusKey: getStatusConfigKey(status),
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [applications]);

  const total = applications.length;

  if (pieData.length === 0) {
    return (
      <p className="text-muted-foreground py-16 text-center text-sm">
        No application data to display.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <ChartContainer
        id="status-chart"
        config={chartConfig}
        className="h-[220px] w-full max-w-[220px] shrink-0"
      >
        <PieChart>
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent hideLabel />}
          />
          <Pie
            data={pieData}
            nameKey="statusKey"
            dataKey="count"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={3}
            cornerRadius={4}
            strokeWidth={0}
            isAnimationActive={true}
          >
            {pieData.map((entry) => (
              <Cell
                key={`cell-${entry.status}`}
                fill={getStatusColor(entry.status)}
              />
            ))}
            <Label
              content={({ viewBox }) => {
                if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                  return (
                    <text
                      x={viewBox.cx}
                      y={viewBox.cy}
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy || 0) - 4}
                        className="fill-foreground text-2xl font-semibold tabular-nums"
                      >
                        {total}
                      </tspan>
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy || 0) + 16}
                        className="fill-muted-foreground text-[11px]"
                      >
                        Total
                      </tspan>
                    </text>
                  );
                }
                return null;
              }}
            />
          </Pie>
        </PieChart>
      </ChartContainer>

      <div className="w-full flex-1 space-y-2">
        {pieData.map((entry) => {
          const pct = total > 0 ? Math.round((entry.count / total) * 100) : 0;
          return (
            <div
              key={entry.status}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: getStatusColor(entry.status) }}
                />
                <span className="text-foreground truncate font-medium">
                  {entry.status}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums">
                <span className="text-foreground font-semibold">
                  {entry.count}
                </span>
                <span className="text-muted-foreground w-8 text-right">
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
