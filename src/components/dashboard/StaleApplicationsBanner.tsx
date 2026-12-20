"use client";

import { STALE_THRESHOLD_DAYS } from "@/lib/stale-applications";
import { Clock, X } from "lucide-react";

interface StaleApplicationsBannerProps {
  staleCount: number;
  staleOnly: boolean;
  onToggleStaleOnly: () => void;
  onDismiss: () => void;
}

export default function StaleApplicationsBanner({
  staleCount,
  staleOnly,
  onToggleStaleOnly,
  onDismiss,
}: StaleApplicationsBannerProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/80 px-4 py-2.5 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          <strong>{staleCount}</strong>{" "}
          {staleCount === 1 ? "application has" : "applications have"} had no
          movement for {STALE_THRESHOLD_DAYS}+ days.
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleStaleOnly}
          className="cursor-pointer rounded-md bg-amber-600/15 px-2.5 py-1 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-600/25 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25"
        >
          {staleOnly ? "Show all" : "Filter stale"}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss reminder"
          className="cursor-pointer rounded p-1 text-amber-700/70 transition-colors hover:bg-amber-600/15 hover:text-amber-950 dark:text-amber-300/70 dark:hover:text-amber-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
