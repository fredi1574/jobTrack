"use client";

import {
  computeStatisticsMetrics,
  type StatisticsMetrics,
} from "@/lib/metrics";
import { cn } from "@/lib/utils";

export { computeStatisticsMetrics, type StatisticsMetrics };

export function StatisticsKpiStrip({
  metrics,
}: {
  metrics: StatisticsMetrics;
}) {
  return (
    <div className="border-border/60 divide-border/60 grid grid-cols-2 divide-x divide-y overflow-hidden rounded-xl border lg:grid-cols-4 lg:divide-y-0">
      <div className="p-4 sm:p-5">
        <p className="text-muted-foreground text-xs font-medium">
          Applications
        </p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
          {metrics.total}
        </p>
        <p className="text-muted-foreground mt-1 text-xs tabular-nums">
          {metrics.activeCount} active in pipeline
        </p>
      </div>

      <div className="p-4 sm:p-5">
        <p className="text-muted-foreground text-xs font-medium">
          Response Rate
        </p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
          {metrics.responseRate}
        </p>
        <p className="text-muted-foreground mt-1 text-xs tabular-nums">
          {metrics.progressedCount} progressed past applied
        </p>
      </div>

      <div className="p-4 sm:p-5">
        <p className="text-muted-foreground text-xs font-medium">
          Interview Rate
        </p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
          {metrics.interviewRate}
        </p>
        <p className="text-muted-foreground mt-1 text-xs tabular-nums">
          {metrics.interviewCount} reached interview
        </p>
      </div>

      <div className="p-4 sm:p-5">
        <p className="text-muted-foreground text-xs font-medium">
          {metrics.avgSalary ? "Offer Rate & Salary" : "Offer Rate"}
        </p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
          {metrics.offerRate}
        </p>
        <p className="text-muted-foreground mt-1 text-xs tabular-nums">
          {metrics.offerCount} offer{metrics.offerCount === 1 ? "" : "s"}
          {metrics.avgSalary ? ` · Avg ${metrics.avgSalary}` : " received"}
        </p>
      </div>
    </div>
  );
}

export function PipelineConversionFunnel({
  metrics,
}: {
  metrics: StatisticsMetrics;
}) {
  if (metrics.total === 0) return null;

  const stages = [
    {
      label: "Applied",
      count: metrics.appliedOrBeyondCount,
      prev: metrics.appliedOrBeyondCount,
      barClass: "bg-sky-500",
    },
    {
      label: "Assessment+",
      count: metrics.assessmentOrBeyondCount,
      prev: metrics.appliedOrBeyondCount,
      barClass: "bg-amber-500",
    },
    {
      label: "Interviewed",
      count: metrics.interviewCount,
      prev: metrics.assessmentOrBeyondCount,
      barClass: "bg-violet-500",
    },
    {
      label: "Offers",
      count: metrics.offerCount,
      prev: metrics.interviewCount,
      barClass: "bg-emerald-500",
    },
  ];

  const base = metrics.appliedOrBeyondCount || 1;

  return (
    <div className="border-border/60 rounded-xl border p-5">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Pipeline Conversion Funnel
          </h2>
          <p className="text-muted-foreground text-xs">
            Stage-to-stage progression including historical interviews
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stages.map((stage, idx) => {
          const widthPct = Math.min(
            100,
            Math.max(
              stage.count > 0 ? 6 : 0,
              Math.round((stage.count / base) * 100),
            ),
          );
          const stepConv =
            idx === 0
              ? stage.count > 0
                ? "100%"
                : "0%"
              : stage.prev > 0
                ? `${Math.min(100, Math.round((stage.count / stage.prev) * 100))}% from prev`
                : "0% from prev";

          return (
            <div
              key={stage.label}
              className="bg-muted/30 border-border/50 space-y-2 rounded-lg border p-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground text-xs font-medium">
                  {stage.label}
                </span>
                <span className="text-base font-semibold tabular-nums">
                  {stage.count}
                </span>
              </div>
              <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    stage.barClass,
                  )}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
              <p className="text-muted-foreground text-[11px] tabular-nums">
                {stepConv}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
