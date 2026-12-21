"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SortDirection } from "@/hooks/useSortableData";
import { POSSIBLE_APPLICATION_STATUSES, STATUS_ICONS } from "@/lib/constants";
import { Hourglass, Search, X } from "lucide-react";
import { Input } from "../ui/input";
import {
  ActiveFilterChips,
  MobileSortControl,
  type SortColumnKey,
} from "./ActiveFilterChips";

interface GlobalFiltersProps {
  locations: string[];
  onFilterChange: (filters: {
    status: string;
    location: string;
    searchTerm: string;
  }) => void;
  currentFilters: {
    status: string;
    location: string;
    searchTerm: string;
  };
  totalCount: number;
  filteredCount: number;
  sortColumn?: SortColumnKey | null;
  sortDirection?: typeof SortDirection.ASC | typeof SortDirection.DESC;
  onSort?: (column: SortColumnKey) => void;
  showMobileSort?: boolean;
  staleOnly?: boolean;
  onClearStale?: () => void;
  onResetAll?: () => void;
}

export default function GlobalFilters({
  locations,
  onFilterChange,
  currentFilters,
  totalCount,
  filteredCount,
  sortColumn,
  sortDirection = SortDirection.DESC,
  onSort,
  showMobileSort = false,
  staleOnly = false,
  onClearStale,
  onResetAll,
}: GlobalFiltersProps) {
  const hasActiveFilters = Boolean(
    currentFilters.status ||
      currentFilters.location ||
      currentFilters.searchTerm.trim() ||
      staleOnly,
  );

  const handleStatusChange = (value: string) =>
    onFilterChange({ ...currentFilters, status: value === "all" ? "" : value });

  const handleLocationChange = (value: string) =>
    onFilterChange({
      ...currentFilters,
      location: value === "all" ? "" : value,
    });

  const handleSearchChange = (value: string) =>
    onFilterChange({ ...currentFilters, searchTerm: value });

  const handleResetFilters = () => {
    if (onResetAll) {
      onResetAll();
      return;
    }
    onFilterChange({ status: "", location: "", searchTerm: "" });
  };

  const validLocations = locations.filter((loc) => loc.trim().length > 0);
  const statusSelectValue = currentFilters.status || "all";

  return (
    <div className="mb-4 space-y-2.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs font-medium tabular-nums">
            Showing{" "}
            <span className="text-foreground font-semibold">
              {filteredCount}
            </span>{" "}
            of{" "}
            <span className="text-foreground font-semibold">{totalCount}</span>{" "}
            {totalCount === 1 ? "application" : "applications"}
          </p>

          {showMobileSort && onSort && (
            <MobileSortControl
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              onSort={onSort}
            />
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search company, role, location..."
              className="h-10 pr-8 pl-9 sm:h-9"
              value={currentFilters.searchTerm}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
            {currentFilters.searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => handleSearchChange("")}
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
            <Select onValueChange={handleStatusChange} value={statusSelectValue}>
              <SelectTrigger className="h-10 w-full sm:h-9 sm:w-[175px]">
                {currentFilters.status === "__active__" ? (
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Hourglass className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                    <SelectValue placeholder="Status">In Progress</SelectValue>
                  </div>
                ) : currentFilters.status ? (
                  <div className="flex min-w-0 items-center gap-1.5">
                    {STATUS_ICONS[currentFilters.status.toLowerCase()]}
                    <SelectValue placeholder="Status">
                      {currentFilters.status}
                    </SelectValue>
                  </div>
                ) : (
                  <SelectValue placeholder="All Statuses" />
                )}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="__active__">
                  <div className="flex items-center gap-1.5">
                    <Hourglass className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                    In Progress
                  </div>
                </SelectItem>
                {POSSIBLE_APPLICATION_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    <div className="flex items-center gap-1.5">
                      {STATUS_ICONS[status.toLowerCase()]}
                      {status}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              onValueChange={handleLocationChange}
              value={currentFilters.location || "all"}
            >
              <SelectTrigger className="h-10 w-full sm:h-9 sm:w-[165px]">
                <SelectValue placeholder="All Locations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {validLocations.map((location) => (
                  <SelectItem key={location} value={location}>
                    {location}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="text-muted-foreground hover:text-foreground w-full sm:w-auto"
            >
              <X className="size-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {hasActiveFilters && (
        <ActiveFilterChips
          status={currentFilters.status}
          location={currentFilters.location}
          searchTerm={currentFilters.searchTerm}
          staleOnly={staleOnly}
          onClearStatus={() => handleStatusChange("all")}
          onClearLocation={() => handleLocationChange("all")}
          onClearSearch={() => handleSearchChange("")}
          onClearStale={onClearStale}
        />
      )}
    </div>
  );
}
