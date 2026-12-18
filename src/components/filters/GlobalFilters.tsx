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
import type { Application as PrismaApplication } from "@prisma/client";
import { ArrowDown, ArrowUp, Hourglass, Search, X } from "lucide-react";
import { Input } from "../ui/input";

type SortColumnKey = keyof PrismaApplication;

const MOBILE_SORT_OPTIONS: { value: SortColumnKey; label: string }[] = [
  { value: "appliedAt", label: "Date Applied" },
  { value: "company", label: "Company" },
  { value: "position", label: "Position" },
  { value: "status", label: "Status" },
  { value: "location", label: "Location" },
];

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

  const handleStatusChange = (value: string) => {
    const newStatus = value === "all" ? "" : value;
    onFilterChange({
      ...currentFilters,
      status: newStatus,
    });
  };

  const handleLocationChange = (value: string) => {
    const newLocation = value === "all" ? "" : value;
    onFilterChange({
      ...currentFilters,
      location: newLocation,
    });
  };

  const handleSearchChange = (value: string) => {
    onFilterChange({
      ...currentFilters,
      searchTerm: value,
    });
  };

  const handleResetFilters = () => {
    if (onResetAll) {
      onResetAll();
      return;
    }
    onFilterChange({
      status: "",
      location: "",
      searchTerm: "",
    });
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

          {/* Mobile Sort Control (< md) */}
          {showMobileSort && onSort && (
            <div className="flex items-center gap-1 md:hidden">
              <Select
                value={(sortColumn as string) || "appliedAt"}
                onValueChange={(value) => onSort(value as SortColumnKey)}
              >
                <SelectTrigger
                  aria-label="Sort applications by"
                  className="h-8 w-auto min-w-[116px] gap-1 px-2.5 text-xs"
                >
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent align="end">
                  {MOBILE_SORT_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Sort direction: ${sortDirection === SortDirection.ASC ? "ascending" : "descending"}`}
                onClick={() => onSort(sortColumn || "appliedAt")}
                className="size-8 shrink-0"
              >
                {sortDirection === SortDirection.ASC ? (
                  <ArrowUp className="size-3.5" />
                ) : (
                  <ArrowDown className="size-3.5" />
                )}
              </Button>
            </div>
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

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {currentFilters.status && (
            <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
              Status:{" "}
              {currentFilters.status === "__active__"
                ? "In Progress"
                : currentFilters.status}
              <button
                type="button"
                onClick={() => handleStatusChange("all")}
                aria-label="Remove status filter"
                className="hover:bg-primary/20 cursor-pointer rounded-full p-0.5"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          {currentFilters.location && (
            <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
              Location: {currentFilters.location}
              <button
                type="button"
                onClick={() => handleLocationChange("all")}
                aria-label="Remove location filter"
                className="hover:bg-primary/20 cursor-pointer rounded-full p-0.5"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          {currentFilters.searchTerm.trim() && (
            <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
              Search: &ldquo;{currentFilters.searchTerm.trim()}&rdquo;
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                aria-label="Remove search filter"
                className="hover:bg-primary/20 cursor-pointer rounded-full p-0.5"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
          {staleOnly && onClearStale && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
              Stale (7+ days)
              <button
                type="button"
                onClick={onClearStale}
                aria-label="Remove stale filter"
                className="cursor-pointer rounded-full p-0.5 hover:bg-amber-500/20"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
