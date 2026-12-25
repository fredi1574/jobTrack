"use client";

import type { FilterState } from "@/components/DashboardClient";
import { useSortableData } from "@/hooks/useSortableData";
import { parseAgentMatchMeta } from "@/lib/agent-match";
import {
  computeDashboardKpis,
  type DashboardKpiCounts,
} from "@/lib/metrics";
import { isApplicationStale } from "@/lib/stale-applications";
import type { Application } from "@prisma/client";
import { useMemo, useState } from "react";

export { computeDashboardKpis, type DashboardKpiCounts };

export type ApplicationSortKey = keyof Application | "fitScore";

const APPLICATION_SORT_ACCESSORS = {
  fitScore: (app: Application) => parseAgentMatchMeta(app.notes)?.score ?? null,
};

const DEFAULT_DESC_SORT_COLUMNS: readonly ApplicationSortKey[] = [
  "fitScore",
  "appliedAt",
];

export function useDashboardFilters(initialApplications: Application[]) {
  const [staleOnly, setStaleOnly] = useState(false);
  const [staleBannerDismissed, setStaleBannerDismissed] = useState(false);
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

  const kpiCounts = useMemo(
    () => computeDashboardKpis(initialApplications),
    [initialApplications],
  );

  const scheduleAlertCount = useMemo(() => {
    const now = new Date();
    const nowMs = now.getTime();
    const ids = new Set<string>();
    for (const app of initialApplications) {
      if (
        app.status === "Interview" &&
        app.interviewDate &&
        new Date(app.interviewDate).getTime() >= nowMs
      ) {
        ids.add(app.id);
      } else if (isApplicationStale(app, now)) {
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
      if (staleOnly && !isApplicationStale(app)) return false;

      const statusMatch = !filters.status
        ? true
        : filters.status === "__active__"
          ? app.status === "Applied" || app.status === "Assessment"
          : app.status === filters.status;

      const locationMatch = filters.location
        ? app.location?.trim() === filters.location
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

  const {
    sortedData: sortedApplications,
    sortColumn,
    sortDirection,
    handleSort,
  } = useSortableData<Application, ApplicationSortKey>(
    filteredApplications,
    "appliedAt",
    "desc",
    {
      customAccessors: APPLICATION_SORT_ACCESSORS,
      defaultDescColumns: DEFAULT_DESC_SORT_COLUMNS,
    },
  );

  return {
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
  };
}
