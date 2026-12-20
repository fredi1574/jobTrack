"use client";

import { cn } from "@/lib/utils";
import { SettingRow } from "../SettingRow";
import { formatUtcDate, type AgentRunItem } from "../types";

export function AgentRunHistory({ agentRuns }: { agentRuns: AgentRunItem[] }) {
  return (
    <SettingRow
      title="Recent agent runs"
      description="History of your last 10 scheduled and manual AI job discovery runs."
    >
      {agentRuns.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          No discovery runs recorded yet. Click{" "}
          <strong className="text-foreground">Search Jobs Now</strong> above or
          wait for the next scheduled run.
        </p>
      ) : (
        <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
          {agentRuns.map((run) => {
            const isFailed = run.status === "failed";
            return (
              <div
                key={run.id}
                className="flex flex-col justify-between gap-1.5 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                        isFailed
                          ? "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                          : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                      )}
                    >
                      {isFailed ? "Failed" : "Completed"}
                    </span>
                    <span className="text-muted-foreground capitalize">
                      {run.trigger}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      • {formatUtcDate(run.startedAt)}
                    </span>
                  </div>
                  {isFailed && run.errorMessage ? (
                    <p className="text-rose-600 dark:text-rose-400 truncate text-xs">
                      {run.errorMessage}
                    </p>
                  ) : (
                    <p className="text-muted-foreground text-xs tabular-nums">
                      {run.totalRaw} scanned → {run.freshCount} new →{" "}
                      <strong className="text-foreground">
                        {run.createdCount} added
                      </strong>{" "}
                      (min score {run.minFitScore})
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SettingRow>
  );
}
