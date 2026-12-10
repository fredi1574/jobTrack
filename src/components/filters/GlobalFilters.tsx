"use client";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { POSSIBLE_APPLICATION_STATUSES, STATUS_ICONS } from "@/lib/constants";
import { Hourglass, Search, X } from "lucide-react";
import { Input } from "../ui/input";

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
}

export default function GlobalFilters({
  locations,
  onFilterChange,
  currentFilters,
  totalCount,
  filteredCount,
}: GlobalFiltersProps) {
  const hasActiveFilters = Boolean(
    currentFilters.status ||
      currentFilters.location ||
      currentFilters.searchTerm.trim(),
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground text-xs font-medium tabular-nums">
          Showing{" "}
          <span className="text-foreground font-semibold">{filteredCount}</span>{" "}
          of <span className="text-foreground font-semibold">{totalCount}</span>{" "}
          {totalCount === 1 ? "application" : "applications"}
        </p>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search company, role, location..."
              className="pl-9 pr-8"
              value={currentFilters.searchTerm}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
            {currentFilters.searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => handleSearchChange("")}
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Select onValueChange={handleStatusChange} value={statusSelectValue}>
            <SelectTrigger className="w-full sm:w-[175px]">
              {currentFilters.status === "__active__" ? (
                <div className="flex items-center gap-1.5">
                  <Hourglass className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                  <SelectValue placeholder="Status">In Progress</SelectValue>
                </div>
              ) : currentFilters.status ? (
                <div className="flex items-center gap-1.5">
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
            <SelectTrigger className="w-full sm:w-[165px]">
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
        </div>
      )}
    </div>
  );
}
