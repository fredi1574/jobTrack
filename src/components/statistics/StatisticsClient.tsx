"use client";

import { POSSIBLE_APPLICATION_STATUSES } from "@/lib/constants";
import { type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { Application as PrismaApplication } from "@prisma/client";
import { useMemo, useState } from "react";
import ApplicationsByDate from "./ApplicationsByDate";
import RankedBreakdownPanel, { buildTopCounts } from "./RankedBreakdownPanel";
import StatusDistribution from "./StatusDistribution";
import {
  computeStatisticsMetrics,
  PipelineConversionFunnel,
  StatisticsKpiStrip,
} from "./StatisticsFunnelAndKpis";

const DATE_RANGES = [
  { value: "all", label: "All" },
  { value: "7", label: "7D" },
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
  { value: "365", label: "1Y" },
] as const;

const STATUS_DOT_COLORS: Record<string, string> = {
  "to apply": "bg-slate-400",
  applied: "bg-sky-500",
  assessment: "bg-amber-500",
  interview: "bg-violet-500",
  offer: "bg-emerald-500",
  rejected: "bg-rose-500",
};

export default function StatisticsClient({
  initialApplications,
  interviewedIds = [],
  currency = "ILS",
}: {
  initialApplications: PrismaApplication[];
  interviewedIds?: string[];
  currency?: CurrencyCode;
}) {
  const interviewedIdSet = useMemo(
    () => new Set(interviewedIds),
    [interviewedIds],
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRangeFilter, setDateRangeFilter] = useState("all");

  const dateFilteredApplications = useMemo(() => {
    if (dateRangeFilter === "all") return initialApplications;
    const days = parseInt(dateRangeFilter, 10);
    const now = new Date();
    const cutoffMs = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - days,
    );

    return initialApplications.filter((app) => {
      if (!app.appliedAt) return false;
      const d = new Date(app.appliedAt);
      if (Number.isNaN(d.getTime())) return false;
      const appDayMs = Date.UTC(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
      );
      return appDayMs >= cutoffMs;
    });
  }, [initialApplications, dateRangeFilter]);

  const filteredApplications = useMemo(() => {
    if (statusFilter === "all") return dateFilteredApplications;
    return dateFilteredApplications.filter(
      (app) => app.status === statusFilter,
    );
  }, [dateFilteredApplications, statusFilter]);

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const app of dateFilteredApplications) {
      const s = app.status?.trim();
      if (s) map[s] = (map[s] || 0) + 1;
    }
    return map;
  }, [dateFilteredApplications]);

  const metrics = useMemo(
    () =>
      computeStatisticsMetrics(filteredApplications, interviewedIdSet, currency),
    [filteredApplications, interviewedIdSet, currency],
  );

  const topPositions = useMemo(
    () => buildTopCounts(filteredApplications, (a) => a.position),
    [filteredApplications],
  );
  const topCompanies = useMemo(
    () => buildTopCounts(filteredApplications, (a) => a.company),
    [filteredApplications],
  );
  const topLocations = useMemo(
    () => buildTopCounts(filteredApplications, (a) => a.location),
    [filteredApplications],
  );
  const topSources = useMemo(
    () => buildTopCounts(filteredApplications, (a) => a.jobSource, "Unknown"),
    [filteredApplications],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-10 md:py-10">
      {/* Header + Segmented Date Filter */}
      <div className="border-border/70 flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Statistics</h1>
          <p className="text-muted-foreground text-sm">
            Track your application funnel, momentum, and top-performing sources.
          </p>
        </div>

        <div
          role="group"
          aria-label="Date range filter"
          className="bg-muted/60 border-border/60 inline-flex w-fit items-center rounded-lg border p-0.5"
        >
          {DATE_RANGES.map((range) => {
            const active = dateRangeFilter === range.value;
            return (
              <button
                key={range.value}
                type="button"
                onClick={() => setDateRangeFilter(range.value)}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {range.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Pipeline Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
            statusFilter === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border/70 bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          All
          <span
            className={cn(
              "tabular-nums",
              statusFilter === "all"
                ? "text-primary-foreground/80"
                : "text-muted-foreground",
            )}
          >
            {dateFilteredApplications.length}
          </span>
        </button>

        {POSSIBLE_APPLICATION_STATUSES.map((status) => {
          const count = statusCounts[status] || 0;
          const active = statusFilter === status;
          const dotColor =
            STATUS_DOT_COLORS[status.toLowerCase()] || "bg-slate-400";

          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : status)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/70 bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              <span className={cn("size-1.5 rounded-full", dotColor)} />
              <span>{status}</span>
              <span className="text-muted-foreground tabular-nums">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <StatisticsKpiStrip metrics={metrics} />

      <PipelineConversionFunnel metrics={metrics} />

      {/* Primary Charts Row (Asymmetric 1.45fr / 1fr) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr]">
        <div className="border-border/60 rounded-xl border p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold tracking-tight">
              Application Activity
            </h2>
            <p className="text-muted-foreground text-xs">
              Daily volume of submitted applications over time
            </p>
          </div>
          <ApplicationsByDate applications={filteredApplications} />
        </div>

        <div className="border-border/60 rounded-xl border p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold tracking-tight">
              Status Breakdown
            </h2>
            <p className="text-muted-foreground text-xs">
              Distribution across pipeline stages
            </p>
          </div>
          <StatusDistribution applications={filteredApplications} />
        </div>
      </div>

      {/* Clean 2x2 Ranked Breakdown Panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <RankedBreakdownPanel
          title="Top Positions"
          subtitle="Most frequently targeted roles"
          items={topPositions}
          total={filteredApplications.length}
          barColorClass="bg-sky-500/12 group-hover:bg-sky-500/18"
          emptyLabel="No position data to display."
        />

        <RankedBreakdownPanel
          title="Top Companies"
          subtitle="Organizations with the most applications"
          items={topCompanies}
          total={filteredApplications.length}
          barColorClass="bg-violet-500/12 group-hover:bg-violet-500/18"
          emptyLabel="No company data to display."
        />

        <RankedBreakdownPanel
          title="Top Locations"
          subtitle="Cities and work regions applied to"
          items={topLocations}
          total={filteredApplications.length}
          barColorClass="bg-emerald-500/12 group-hover:bg-emerald-500/18"
          emptyLabel="No location data to display."
        />

        <RankedBreakdownPanel
          title="Top Sources"
          subtitle="Where your job applications originate"
          items={topSources}
          total={filteredApplications.length}
          barColorClass="bg-amber-500/12 group-hover:bg-amber-500/18"
          emptyLabel="No source data to display."
        />
      </div>
    </div>
  );
}
