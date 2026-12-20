"use client";

import type { DashboardKpiCounts } from "@/hooks/useDashboardFilters";
import { cn } from "@/lib/utils";

interface DashboardKpiStripProps {
  kpiCounts: DashboardKpiCounts;
  activeStatusFilter: string;
  onSelectStatus: (targetStatus: string) => void;
}

export default function DashboardKpiStrip({
  kpiCounts,
  activeStatusFilter,
  onSelectStatus,
}: DashboardKpiStripProps) {
  const kpiCards = [
    {
      label: "Total Applications",
      value: kpiCounts.total,
      sub: `${kpiCounts.toApply} queued to apply`,
      badge:
        kpiCounts.addedThisWeek > 0
          ? `+${kpiCounts.addedThisWeek} this wk`
          : null,
      filterKey: "",
      dotClass: "bg-primary",
      accentClass: "bg-primary",
    },
    {
      label: "In Progress",
      value: kpiCounts.active,
      sub: "Applied & assessments",
      badge: null,
      filterKey: "__active__",
      dotClass: "bg-sky-500",
      accentClass: "bg-sky-500",
    },
    {
      label: "Interviews",
      value: kpiCounts.interviews,
      sub:
        kpiCounts.interviewRate > 0
          ? `${kpiCounts.interviewRate}% interview rate`
          : "Active interview rounds",
      badge: null,
      filterKey: "Interview",
      dotClass: "bg-violet-500",
      accentClass: "bg-violet-500",
    },
    {
      label: "Offers",
      value: kpiCounts.offers,
      sub: "Offers received",
      badge: null,
      filterKey: "Offer",
      dotClass: "bg-emerald-500",
      accentClass: "bg-emerald-500",
    },
  ];

  return (
    <div className="border-border/60 divide-border/60 bg-card surface-elevated grid grid-cols-2 divide-x divide-y overflow-hidden rounded-xl border lg:grid-cols-4 lg:divide-y-0">
      {kpiCards.map((card) => {
        const isSelected =
          card.filterKey !== "" && activeStatusFilter === card.filterKey;

        return (
          <button
            key={card.label}
            type="button"
            onClick={() => onSelectStatus(card.filterKey)}
            className={cn(
              "group hover:bg-muted/40 relative cursor-pointer p-4 text-left transition-colors sm:p-5",
              isSelected && "bg-primary/6 ring-primary/25 ring-1 ring-inset",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-x-0 top-0 h-0.5 transition-opacity",
                card.accentClass,
                isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-50",
              )}
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn("size-1.5 shrink-0 rounded-full", card.dotClass)}
                />
                <p className="text-muted-foreground truncate text-xs font-medium">
                  {card.label}
                </p>
              </div>
              {card.badge && (
                <span className="shrink-0 rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                  {card.badge}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {card.value}
            </p>
            <p className="text-muted-foreground mt-1 truncate text-xs">
              {card.sub}
            </p>
          </button>
        );
      })}
    </div>
  );
}
