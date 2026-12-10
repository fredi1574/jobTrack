"use client";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useSortableData } from "@/hooks/useSortableData";
import { prepareApplicationsForCsv } from "@/lib/csv.utils";
import { getDaysSince } from "@/lib/date.utils";
import { cn } from "@/lib/utils";
import type { Application } from "@prisma/client";
import {
  Briefcase,
  Calendar,
  Handshake,
  Hourglass,
  MessagesSquare,
} from "lucide-react";
import { useMemo, useState } from "react";
import ApplicationList from "./ApplicationList";
import DashboardHeader from "./DashboardHeader";
import GlobalFilters from "./filters/GlobalFilters";
import KanbanBoard from "./KanbanBoard";
import ScheduleView from "./ScheduleView";

export interface FilterState {
  status: string;
  location: string;
  searchTerm: string;
}

const TERMINAL_STATUSES = new Set(["to apply", "rejected", "offer"]);

export default function DashboardClient({
  initialApplications,
}: {
  initialApplications: Application[];
}) {
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [filters, setFilters] = useState<FilterState>({
    status: "",
    location: "",
    searchTerm: "",
  });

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
    for (const app of initialApplications) {
      const status = app.status.toLowerCase();
      if (status === "applied" || status === "assessment") active++;
      if (status === "interview") interviews++;
      if (status === "offer") offers++;
    }
    return {
      total: initialApplications.length,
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

  const filteredApplications = useMemo(() => {
    const normalizedSearch = filters.searchTerm.trim().toLowerCase();
    return initialApplications.filter((app) => {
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
  }, [initialApplications, filters]);

  const hasActiveFilters = Boolean(
    filters.status || filters.location || filters.searchTerm.trim(),
  );

  const handleClearFilters = () => {
    setFilters({ status: "", location: "", searchTerm: "" });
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
      filterKey: "",
      icon: Briefcase,
      accent: "text-primary bg-primary/10",
    },
    {
      label: "In Progress",
      value: kpiCounts.active,
      filterKey: "__active__",
      icon: Hourglass,
      accent: "text-sky-600 bg-sky-500/12 dark:text-sky-400",
    },
    {
      label: "Interviews",
      value: kpiCounts.interviews,
      filterKey: "Interview",
      icon: MessagesSquare,
      accent: "text-purple-600 bg-purple-500/12 dark:text-purple-400",
    },
    {
      label: "Offers",
      value: kpiCounts.offers,
      filterKey: "Offer",
      icon: Handshake,
      accent: "text-emerald-600 bg-emerald-500/12 dark:text-emerald-400",
    },
  ];

  return (
    <div className="relative">
      <Drawer direction="right">
        <div className="container mx-auto max-w-7xl p-4 md:p-6 lg:p-8">
          <DashboardHeader
            dataForCsv={dataForCsv}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            scheduleAlertCount={scheduleAlertCount}
          />

          {/* Clickable 4-Card KPI Strip */}
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              const isSelected =
                card.filterKey === ""
                  ? filters.status === ""
                  : filters.status === card.filterKey;

              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => handleKpiClick(card.filterKey)}
                  className={cn(
                    "bg-card border-border/80 flex cursor-pointer items-center justify-between rounded-xl border p-4 text-left shadow-xs transition-all hover:border-primary/40 hover:shadow-sm",
                    isSelected &&
                      card.filterKey !== "" &&
                      "border-primary ring-primary/20 ring-2",
                  )}
                >
                  <div>
                    <p className="text-muted-foreground text-xs font-medium">
                      {card.label}
                    </p>
                    <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">
                      {card.value}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-lg",
                      card.accent,
                    )}
                  >
                    <Icon className="size-5" />
                  </div>
                </button>
              );
            })}
          </div>

          <GlobalFilters
            locations={locations}
            onFilterChange={setFilters}
            currentFilters={filters}
            totalCount={initialApplications.length}
            filteredCount={filteredApplications.length}
          />

          {viewMode === "table" ? (
            <ApplicationList
              applications={sortedApplications}
              totalCount={initialApplications.length}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              handleSort={handleSort}
            />
          ) : (
            <KanbanBoard applications={sortedApplications} />
          )}
        </div>

        {/* Desktop Floating Schedule Button with Badge */}
        <div className="hidden md:block">
          <DrawerTrigger asChild>
            <Button
              variant="secondary"
              className="border-border fixed top-1/2 right-0 z-20 flex h-14 -translate-y-1/2 items-center gap-2 rounded-l-xl rounded-r-none border border-r-0 px-3.5 shadow-md"
            >
              <Calendar className="h-4 w-4" />
              <span className="text-xs font-medium">Schedule</span>
              {scheduleAlertCount > 0 && (
                <span className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums">
                  {scheduleAlertCount}
                </span>
              )}
            </Button>
          </DrawerTrigger>
        </div>

        <DrawerContent className="flex h-full flex-col">
          <DrawerTitle className="my-2 text-center text-xl font-bold">
            Schedule
          </DrawerTitle>
          <DrawerDescription className="text-center text-gray-500">
            Your upcoming interviews & follow-ups
          </DrawerDescription>
          <ScheduleView applications={initialApplications} />
        </DrawerContent>
      </Drawer>
    </div>
  );
}
