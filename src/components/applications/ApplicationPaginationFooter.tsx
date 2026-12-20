"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

interface ApplicationPaginationFooterProps {
  rangeStart: number;
  rangeEnd: number;
  totalItems: number;
  pageSize: number;
  safePage: number;
  totalPages: number;
  onPageSizeChange: (size: number) => void;
  onPageChange: (page: number) => void;
}

export default function ApplicationPaginationFooter({
  rangeStart,
  rangeEnd,
  totalItems,
  pageSize,
  safePage,
  totalPages,
  onPageSizeChange,
  onPageChange,
}: ApplicationPaginationFooterProps) {
  return (
    <div className="border-border/70 bg-muted/20 flex flex-col items-center justify-between gap-2.5 border-t px-4 py-2.5 text-xs sm:flex-row">
      <div className="text-muted-foreground flex items-center gap-2 tabular-nums">
        <span>
          Showing <strong className="text-foreground">{rangeStart}</strong>–
          <strong className="text-foreground">{rangeEnd}</strong> of{" "}
          <strong className="text-foreground">{totalItems}</strong>
        </span>
        <select
          aria-label="Rows per page"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="border-border bg-background rounded-md border px-2 py-0.5 text-xs"
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size} / page
            </option>
          ))}
        </select>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            className="h-7 px-2 text-xs"
          >
            <ChevronLeft className="mr-0.5 size-3.5" />
            Prev
          </Button>
          <span className="text-muted-foreground px-1.5 tabular-nums">
            Page {safePage} / {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            className="h-7 px-2 text-xs"
          >
            Next
            <ChevronRight className="ml-0.5 size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
