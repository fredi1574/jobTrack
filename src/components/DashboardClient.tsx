"use client";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useDashboardFilters } from "@/hooks/useDashboardFilters";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { CurrencyCode } from "@/lib/currency";
import { prepareApplicationsForCsv } from "@/lib/csv.utils";
import type { Application } from "@prisma/client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import ApplicationList from "./ApplicationList";
import DashboardKpiStrip from "./dashboard/DashboardKpiStrip";
import StaleApplicationsBanner from "./dashboard/StaleApplicationsBanner";
import DashboardHeader from "./DashboardHeader";
import GlobalFilters from "./filters/GlobalFilters";
import { Skeleton } from "./ui/skeleton";

const KanbanBoard = dynamic(() => import("./KanbanBoard"), {
  loading: () => (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton
          key={i}
          className="h-80 w-[280px] shrink-0 rounded-xl md:flex-1"
        />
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

const VIEW_MODE_STORAGE_KEY = "jobtrack:viewMode";
const VIEW_MODES = ["table", "kanban"] as const;

export default function DashboardClient({
  initialApplications,
  currency = "ILS",
}: {
  initialApplications: Application[];
  currency?: CurrencyCode;
}) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [viewMode, setViewMode] = useLocalStorageState<"table" | "kanban">(
    VIEW_MODE_STORAGE_KEY,
    "table",
    VIEW_MODES,
  );
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const {
    filters,
    setFilters,
    staleOnly,
    setStaleOnly,
    staleBannerDismissed,
    setStaleBannerDismissed,
    locations,
    kpiCounts,
    scheduleAlertCount,
    staleCount,
    filteredApplications,
    sortedApplications,
    hasActiveFilters,
    handleClearFilters,
    handleKpiClick,
    sortColumn,
    sortDirection,
    handleSort,
  } = useDashboardFilters(initialApplications);

  const dataForCsv = useMemo(
    () => prepareApplicationsForCsv(initialApplications),
    [initialApplications],
  );

  return (
    <div className="relative">
      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
      >
        <div className="w-full space-y-5 px-4 py-6 md:px-6 md:py-8 lg:px-8">
          <DashboardHeader
            dataForCsv={dataForCsv}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            scheduleAlertCount={scheduleAlertCount}
            currency={currency}
          />

          <DashboardKpiStrip
            kpiCounts={kpiCounts}
            activeStatusFilter={filters.status}
            onSelectStatus={handleKpiClick}
          />

          {staleCount > 0 && !staleBannerDismissed && (
            <StaleApplicationsBanner
              staleCount={staleCount}
              staleOnly={staleOnly}
              onToggleStaleOnly={() => setStaleOnly((prev) => !prev)}
              onDismiss={() => {
                setStaleBannerDismissed(true);
                setStaleOnly(false);
              }}
            />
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
            staleOnly={staleOnly}
            onClearStale={() => setStaleOnly(false)}
            onResetAll={handleClearFilters}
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
