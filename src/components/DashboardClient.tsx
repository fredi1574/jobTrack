"use client";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSortableData } from "@/hooks/useSortableData";
import type { CurrencyCode } from "@/lib/currency";
import { prepareApplicationsForCsv } from "@/lib/csv.utils";
import { getDaysSince } from "@/lib/date.utils";
import { isApplicationStale, STALE_THRESHOLD_DAYS } from "@/lib/stale-applications";
import { cn } from "@/lib/utils";
import type { Application } from "@prisma/client";
import { Clock, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import ApplicationList from "./ApplicationList";
import DashboardHeader from "./DashboardHeader";
import GlobalFilters from "./filters/GlobalFilters";
import { Skeleton } from "./ui/skeleton";

const KanbanBoard = dynamic(() => import("./KanbanBoard"), {
  loading: () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-72 w-full rounded-xl" />
      ))}
    </div>
  ),
});

const ScheduleView = dynamic(() => import("./ScheduleView"), {
  loading: () => (
    <div className="space-y-3 p-4">
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  ),
});

export interface FilterState {
  status: string;
  location: string;
  searchTerm: string;
}

const TERMINAL_STATUSES = new Set(["to apply", "rejected", "offer"]);
const VIEW_MODE_STORAGE_KEY = "jobtrack:viewMode";

export default function DashboardClient({
  initialApplications,
  currency = "ILS",
}: {
  initialApplications: Application[];
  currency?: CurrencyCode;
}) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [staleOnly, setStaleOnly] = useState(false);
  const [staleBannerDismissed, setStaleBannerDismissed] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    status: "",
    location: "",
    searchTerm: "",
  });

  // Restore persisted viewMode (table vs kanban) on mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === "table" || saved === "kanban") {
        setViewMode(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleViewModeChange = (mode: "table" | "kanban") => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const locations = useMemo(() => {
    const unique = new Set<string>();
    for (const app of initialApplications) {
      const trimmed = app.location?.trim();
      if (trimmed) unique.add(trimmed);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [initialApplications]);

  const kpiCounts = useMemo(() => {
    let active = 0;
    let interviews = 0;
    let offers = 0;
    let toApply = 0;
    for (const app of initialApplications) {
      const status = app.status.toLowerCase();
      if (status === "to apply") toApply++;
      if (status === "applied" || status === "assessment") active++;
      if (status === "interview") interviews++;
      if (status === "offer") offers++;
    }
    return {
      total: initialApplications.length,
      toApply,
      active,
      interviews,
      offers,
    };
  }, [initialApplications]);

  const scheduleAlertCount = useMemo(() => {
    const now = Date.now();
    const ids = new Set<string>();
    for (const app of initialApplications) {
      if (
        app.status === "Interview" &&
        app.interviewDate &&
        new Date(app.interviewDate).getTime() >= now
      ) {
        ids.add(app.id);
      } else if (
        !TERMINAL_STATUSES.has(app.status.toLowerCase()) &&
        app.lastStatusChangeDate &&
        getDaysSince(app.lastStatusChangeDate) > 7
      ) {
        ids.add(app.id);
      }
    }
    return ids.size;
  }, [initialApplications]);

  const staleCount = useMemo(() => {
    let count = 0;
    for (const app of initialApplications) {
      if (isApplicationStale(app)) count += 1;
    }
    return count;
  }, [initialApplications]);

  const filteredApplications = useMemo(() => {
    const normalizedSearch = filters.searchTerm.trim().toLowerCase();
    return initialApplications.filter((app) => {
      if (staleOnly && !isApplicationStale(app)) {
        return false;
      }

      const statusMatch = !filters.status
        ? true
        : filters.status === "__active__"
          ? app.status === "Applied" || app.status === "Assessment"
          : app.status === filters.status;

      const locationMatch = filters.location
        ? app.location === filters.location
        : true;

      const searchTermMatch = normalizedSearch
        ? app.company.toLowerCase().includes(normalizedSearch) ||
          app.position.toLowerCase().includes(normalizedSearch) ||
          (app.location &&
            app.location.toLowerCase().includes(normalizedSearch))
        : true;

      return statusMatch && locationMatch && searchTermMatch;
    });
  }, [initialApplications, filters, staleOnly]);

  const hasActiveFilters = Boolean(
    filters.status || filters.location || filters.searchTerm.trim() || staleOnly,
  );

  const handleClearFilters = () => {
    setFilters({ status: "", location: "", searchTerm: "" });
    setStaleOnly(false);
  };

  const handleKpiClick = (targetStatus: string) => {
    setFilters((prev) => ({
      ...prev,
      status: prev.status === targetStatus ? "" : targetStatus,
    }));
  };

  const dataForCsv = useMemo(
    () => prepareApplicationsForCsv(initialApplications),
    [initialApplications],
  );

  const {
    sortedData: sortedApplications,
    sortColumn,
    sortDirection,
    handleSort,
  } = useSortableData<Application>(filteredApplications, "appliedAt", "desc");

  const kpiCards = [
    {
      label: "Total Applications",
      value: kpiCounts.total,
      sub: `${kpiCounts.toApply} queued to apply`,
      filterKey: "",
      dotClass: "bg-primary",
    },
    {
      label: "In Progress",
      value: kpiCounts.active,
      sub: "Applied & assessments",
      filterKey: "__active__",
      dotClass: "bg-sky-500",
    },
    {
      label: "Interviews",
      value: kpiCounts.interviews,
      sub: "Active interview rounds",
      filterKey: "Interview",
      dotClass: "bg-violet-500",
    },
    {
      label: "Offers",
      value: kpiCounts.offers,
      sub: "Offers received",
      filterKey: "Offer",
      dotClass: "bg-emerald-500",
    },
  ];

  return (
    <div className="relative">
      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
      >
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 md:px-10 md:py-10">
          <DashboardHeader
            dataForCsv={dataForCsv}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            scheduleAlertCount={scheduleAlertCount}
          />

          {/* Unified Hairline-Divided Hero KPI Strip (matching Statistics) */}
          <div className="border-border/60 divide-border/60 bg-card grid grid-cols-2 divide-x divide-y overflow-hidden rounded-xl border lg:grid-cols-4 lg:divide-y-0">
            {kpiCards.map((card) => {
              const isSelected =
                card.filterKey !== "" && filters.status === card.filterKey;

              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => handleKpiClick(card.filterKey)}
                  className={cn(
                    "hover:bg-muted/40 cursor-pointer p-4 text-left transition-colors sm:p-5",
                    isSelected && "bg-primary/5",
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={cn("size-1.5 rounded-full", card.dotClass)} />
                    <p className="text-muted-foreground truncate text-xs font-medium">
                      {card.label}
                    </p>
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

          {staleCount > 0 && !staleBannerDismissed && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-2.5 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong>{staleCount}</strong>{" "}
                  {staleCount === 1 ? "application has" : "applications have"}{" "}
                  had no movement for {STALE_THRESHOLD_DAYS}+ days.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStaleOnly((prev) => !prev)}
                  className="cursor-pointer rounded-md bg-amber-600/15 px-2.5 py-1 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-600/25 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25"
                >
                  {staleOnly ? "Show all" : "Filter stale"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStaleBannerDismissed(true);
                    setStaleOnly(false);
                  }}
                  aria-label="Dismiss reminder"
                  className="cursor-pointer rounded p-1 text-amber-700/70 transition-colors hover:bg-amber-600/15 hover:text-amber-950 dark:text-amber-300/70 dark:hover:text-amber-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <GlobalFilters
            locations={locations}
            onFilterChange={setFilters}
            currentFilters={filters}
            totalCount={initialApplications.length}
            filteredCount={filteredApplications.length}
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSort={handleSort}
            showMobileSort={viewMode === "table"}
          />

          {viewMode === "table" ? (
            <ApplicationList
              applications={sortedApplications}
              currency={currency}
              totalCount={initialApplications.length}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              handleSort={handleSort}
            />
          ) : (
            <KanbanBoard
              applications={sortedApplications}
              currency={currency}
            />
          )}
        </div>

        <DrawerContent className="flex max-h-[88dvh] flex-col pb-[env(safe-area-inset-bottom)] md:h-full md:max-h-none md:w-[390px] md:max-w-[390px] md:pb-0">
          <div className="shrink-0 px-4 pt-3 pb-2 text-center">
            <DrawerTitle className="text-lg font-bold md:text-xl">
              Schedule
            </DrawerTitle>
            <DrawerDescription className="text-muted-foreground text-xs sm:text-sm">
              Your upcoming interviews &amp; follow-ups
            </DrawerDescription>
          </div>
          {scheduleOpen && <ScheduleView applications={initialApplications} />}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
