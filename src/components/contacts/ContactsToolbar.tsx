"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, SearchX, UserPlus, X } from "lucide-react";

interface ContactsToolbarProps {
  totalCount: number;
  filteredCount: number;
  searchTerm: string;
  companyFilter: string;
  companies: string[];
  hasFilters: boolean;
  onSearchChange: (val: string) => void;
  onCompanyChange: (val: string) => void;
  onResetFilters: () => void;
}

export function ContactsToolbar({
  totalCount,
  filteredCount,
  searchTerm,
  companyFilter,
  companies,
  hasFilters,
  onSearchChange,
  onCompanyChange,
  onResetFilters,
}: ContactsToolbarProps) {
  return (
    <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <p className="text-muted-foreground text-xs font-medium tabular-nums">
        Showing{" "}
        <span className="text-foreground font-semibold">{filteredCount}</span>{" "}
        of <span className="text-foreground font-semibold">{totalCount}</span>{" "}
        {totalCount === 1 ? "contact" : "contacts"}
      </p>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
        <div className="relative w-full sm:w-64">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="text"
            placeholder="Search contacts..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-10 pr-8 pl-9 sm:h-9"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange("")}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {companies.length > 0 && (
          <Select
            value={companyFilter || "all"}
            onValueChange={(v) => onCompanyChange(v === "all" ? "" : v)}
          >
            <SelectTrigger className="h-10 w-full sm:h-9 sm:w-[170px]">
              <SelectValue placeholder="All Companies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Companies</SelectItem>
              {companies.map((company) => (
                <SelectItem key={company} value={company}>
                  {company}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full sm:w-auto"
            onClick={onResetFilters}
          >
            <X className="size-3.5" />
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}

export function ContactsEmptyState({
  variant,
  onAction,
}: {
  variant: "empty" | "no-matches";
  onAction: () => void;
}) {
  if (variant === "empty") {
    return (
      <div className="bg-card border-border/80 surface-elevated mt-6 rounded-xl border border-dashed p-8 text-center sm:p-12">
        <div className="bg-primary/10 text-primary mx-auto flex size-12 items-center justify-center rounded-2xl">
          <UserPlus className="size-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">No contacts yet</h2>
        <p className="text-muted-foreground mx-auto mt-1 max-w-sm text-sm">
          Save recruiters, hiring managers, and referrals to keep your network
          organized alongside your applications.
        </p>
        <Button size="sm" className="mt-5" onClick={onAction}>
          <UserPlus className="size-4" />
          Add your first contact
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-card border-border/80 surface-elevated mt-4 rounded-xl border border-dashed p-8 text-center sm:p-12">
      <div className="bg-muted text-muted-foreground mx-auto flex size-12 items-center justify-center rounded-2xl">
        <SearchX className="size-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold">No matching contacts</h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Try a different search term or clear the company filter.
      </p>
      <Button
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={onAction}
      >
        Clear Filters
      </Button>
    </div>
  );
}
