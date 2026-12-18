"use client";


import { POSSIBLE_APPLICATION_STATUSES } from "@/lib/constants";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { Application as PrismaApplication } from "@prisma/client";
import { useMemo, useState } from "react";
import ApplicationsByDate from "./ApplicationsByDate";
import StatusDistribution from "./StatusDistribution";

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

interface RankedItem {
  label: string;
  count: number;
}

function RankedBreakdownPanel({
  title,
  subtitle,
  items,
  total,
  barColorClass,
  emptyLabel,
}: {
  title: string;
  subtitle: string;
  items: RankedItem[];
  total: number;
  barColorClass: string;
  emptyLabel: string;
}) {
  const maxCount = items[0]?.count || 1;

  return (
    <div className="border-border/60 flex flex-col rounded-xl border p-5">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          <p className="text-muted-foreground text-xs">{subtitle}</p>
        </div>
        {items.length > 0 && (
          <span className="text-muted-foreground text-[11px] tabular-nums">
            Top {items.length}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-xs">
          {emptyLabel}
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const widthPct = Math.max(4, Math.round((item.count / maxCount) * 100));
            const sharePct =
              total > 0 ? Math.round((item.count / total) * 100) : 0;

            return (
              <div
                key={item.label}
                className="group relative overflow-hidden rounded-md px-2.5 py-1.5"
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-md transition-all duration-300",
                    barColorClass,
                  )}
                  style={{ width: `${widthPct}%` }}
                />
                <div className="relative flex items-center justify-between gap-3 text-xs">
                  <span
                    className="text-foreground truncate font-medium"
                    title={item.label}
                  >
                    {item.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="text-foreground font-semibold">
                      {item.count}
                    </span>
                    <span className="text-muted-foreground w-8 text-right text-[11px]">
                      {sharePct}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function buildTopCounts(
  apps: PrismaApplication[],
  extractor: (app: PrismaApplication) => string | null | undefined,
  fallback?: string,
  limit = 7,
): RankedItem[] {
  const counts: Record<string, number> = {};
  for (const app of apps) {
    const raw = extractor(app)?.trim() || fallback;
    if (!raw) continue;
    counts[raw] = (counts[raw] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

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

  // Date-filtered applications (used for pipeline status pill counts so pills stay meaningful when filtering by status)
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

  const metrics = useMemo(() => {
    const total = filteredApplications.length;
    if (total === 0) {
      return {
        total: 0,
        activeCount: 0,
        progressedCount: 0,
        appliedOrBeyondCount: 0,
        assessmentOrBeyondCount: 0,
        interviewCount: 0,
        offerCount: 0,
        responseRate: "0%",
        interviewRate: "0%",
        offerRate: "0%",
        avgSalary: null as string | null,
      };
    }

    const activeCount = filteredApplications.filter((a) => {
      const s = a.status.toLowerCase();
      return s === "applied" || s === "assessment" || s === "interview";
    }).length;

    const progressedCount = filteredApplications.filter((a) => {
      const s = a.status.toLowerCase();
      return s !== "applied" && s !== "to apply";
    }).length;

    const interviewCount = filteredApplications.filter((a) => {
      const s = a.status.toLowerCase();
      return (
        s === "interview" ||
        s === "offer" ||
        Boolean(a.interviewDate) ||
        interviewedIdSet.has(a.id)
      );
    }).length;

    const offerCount = filteredApplications.filter(
      (a) => a.status.toLowerCase() === "offer",
    ).length;

    const salaries = filteredApplications
      .map((a) => a.salary)
      .filter((s): s is number => typeof s === "number" && s > 0);
    const avgSalary =
      salaries.length > 0
        ? formatSalary(
            salaries.reduce((sum, v) => sum + v, 0) / salaries.length,
            currency,
          )
        : null;

    const appliedOrBeyondCount = filteredApplications.filter(
      (a) => a.status.toLowerCase() !== "to apply",
    ).length;

    const assessmentOrBeyondCount = filteredApplications.filter((a) => {
      const s = a.status.toLowerCase();
      return (
        s === "assessment" ||
        s === "interview" ||
        s === "offer" ||
        Boolean(a.interviewDate) ||
        interviewedIdSet.has(a.id)
      );
    }).length;

    const pctOfApplied = (n: number) =>
      appliedOrBeyondCount > 0
        ? `${Math.min(100, Math.round((n / appliedOrBeyondCount) * 100))}%`
        : "0%";

    return {
      total,
      activeCount,
      progressedCount,
      appliedOrBeyondCount,
      assessmentOrBeyondCount,
      interviewCount,
      offerCount,
      responseRate: pctOfApplied(progressedCount),
      interviewRate: pctOfApplied(interviewCount),
      offerRate: pctOfApplied(offerCount),
      avgSalary,
    };
  }, [filteredApplications, interviewedIdSet, currency]);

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

      {/* Unified Hairline-Divided Hero KPI Strip */}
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

      {/* Pipeline Conversion Funnel Bar */}
      {metrics.total > 0 && (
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
            {[
              {
                label: "Applied",
                count: metrics.appliedOrBeyondCount ?? 0,
                prev: metrics.appliedOrBeyondCount ?? 0,
                barClass: "bg-sky-500",
              },
              {
                label: "Assessment+",
                count: metrics.assessmentOrBeyondCount ?? 0,
                prev: metrics.appliedOrBeyondCount ?? 0,
                barClass: "bg-amber-500",
              },
              {
                label: "Interviewed",
                count: metrics.interviewCount,
                prev: metrics.assessmentOrBeyondCount ?? 0,
                barClass: "bg-violet-500",
              },
              {
                label: "Offers",
                count: metrics.offerCount,
                prev: metrics.interviewCount,
                barClass: "bg-emerald-500",
              },
            ].map((stage, idx) => {
              const base = metrics.appliedOrBeyondCount || 1;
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
      )}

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
