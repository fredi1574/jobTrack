"use client";

import { cn } from "@/lib/utils";
import type { Application as PrismaApplication } from "@prisma/client";

export interface RankedItem {
  label: string;
  count: number;
}

export function buildTopCounts(
  apps: PrismaApplication[],
  extractor: (app: PrismaApplication) => string | null | undefined,
  fallback?: string,
  limit = 7,
): RankedItem[] {
  const counts: Record<string, number> = {};
  for (const app of apps) {
    const raw = extractor(app)?.trim() || fallback;
    if (!raw) continue;
    counts[raw] = (counts[raw] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export default function RankedBreakdownPanel({
  title,
  subtitle,
  items,
  total,
  barColorClass,
  emptyLabel,
}: {
  title: string;
  subtitle: string;
  items: RankedItem[];
  total: number;
  barColorClass: string;
  emptyLabel: string;
}) {
  const maxCount = items[0]?.count || 1;

  return (
    <div className="border-border/60 flex flex-col rounded-xl border p-5">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          <p className="text-muted-foreground text-xs">{subtitle}</p>
        </div>
        {items.length > 0 && (
          <span className="text-muted-foreground text-[11px] tabular-nums">
            Top {items.length}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-xs">
          {emptyLabel}
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const widthPct = Math.max(
              4,
              Math.round((item.count / maxCount) * 100),
            );
            const sharePct =
              total > 0 ? Math.round((item.count / total) * 100) : 0;

            return (
              <div
                key={item.label}
                className="group relative overflow-hidden rounded-md px-2.5 py-1.5"
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-md transition-all duration-300",
                    barColorClass,
                  )}
                  style={{ width: `${widthPct}%` }}
                />
                <div className="relative flex items-center justify-between gap-3 text-xs">
                  <span
                    className="text-foreground truncate font-medium"
                    title={item.label}
                  >
                    {item.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="text-foreground font-semibold">
                      {item.count}
                    </span>
                    <span className="text-muted-foreground w-8 text-right text-[11px]">
                      {sharePct}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
