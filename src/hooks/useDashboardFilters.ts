"use client";

import type { FilterState } from "@/components/DashboardClient";
import { useSortableData } from "@/hooks/useSortableData";
import { isApplicationStale } from "@/lib/stale-applications";
import type { Application } from "@prisma/client";
import { useMemo, useState } from "react";

export interface DashboardKpiCounts {
  total: number;
  toApply: number;
  active: number;
  interviews: number;
  offers: number;
  addedThisWeek: number;
  interviewRate: number;
}

export function computeDashboardKpis(
  applications: Application[],
): DashboardKpiCounts {
  let active = 0;
  let interviews = 0;
  let offers = 0;
  let toApply = 0;
  let addedThisWeek = 0;
  const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  for (const app of applications) {
    const status = app.status.toLowerCase();
    if (status === "to apply") toApply++;
    if (status === "applied" || status === "assessment") active++;
    if (status === "interview") interviews++;
    if (status === "offer") offers++;
    if (app.appliedAt && new Date(app.appliedAt).getTime() >= weekAgoMs) {
      addedThisWeek++;
    }
  }

  const appliedOrBeyond = Math.max(0, applications.length - toApply);
  const interviewRate =
    appliedOrBeyond > 0
      ? Math.round(((interviews + offers) / appliedOrBeyond) * 100)
      : 0;

  return {
    total: applications.length,
    toApply,
    active,
    interviews,
    offers,
    addedThisWeek,
    interviewRate,
  };
}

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
  } = useSortableData<Application>(filteredApplications, "appliedAt", "desc");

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
