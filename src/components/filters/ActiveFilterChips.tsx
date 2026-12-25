"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ApplicationSortKey } from "@/hooks/useDashboardFilters";
import { SortDirection } from "@/hooks/useSortableData";
import { ArrowDown, ArrowUp, X } from "lucide-react";

export type SortColumnKey = ApplicationSortKey;

const MOBILE_SORT_OPTIONS: { value: SortColumnKey; label: string }[] = [
  { value: "appliedAt", label: "Date Applied" },
  { value: "fitScore", label: "Fit Score" },
  { value: "company", label: "Company" },
  { value: "position", label: "Position" },
  { value: "status", label: "Status" },
  { value: "location", label: "Location" },
];

export function MobileSortControl({
  sortColumn,
  sortDirection,
  onSort,
}: {
  sortColumn?: SortColumnKey | null;
  sortDirection: typeof SortDirection.ASC | typeof SortDirection.DESC;
  onSort: (column: SortColumnKey) => void;
}) {
  return (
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
  );
}

export function ActiveFilterChips({
  status,
  location,
  searchTerm,
  staleOnly,
  onClearStatus,
  onClearLocation,
  onClearSearch,
  onClearStale,
}: {
  status: string;
  location: string;
  searchTerm: string;
  staleOnly: boolean;
  onClearStatus: () => void;
  onClearLocation: () => void;
  onClearSearch: () => void;
  onClearStale?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status && (
        <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          Status: {status === "__active__" ? "In Progress" : status}
          <button
            type="button"
            onClick={onClearStatus}
            aria-label="Remove status filter"
            className="hover:bg-primary/20 cursor-pointer rounded-full p-0.5"
          >
            <X className="size-3" />
          </button>
        </span>
      )}
      {location && (
        <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          Location: {location}
          <button
            type="button"
            onClick={onClearLocation}
            aria-label="Remove location filter"
            className="hover:bg-primary/20 cursor-pointer rounded-full p-0.5"
          >
            <X className="size-3" />
          </button>
        </span>
      )}
      {searchTerm.trim() && (
        <span className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
          Search: &ldquo;{searchTerm.trim()}&rdquo;
          <button
            type="button"
            onClick={onClearSearch}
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
  );
}
