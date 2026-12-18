"use client";

import { cn } from "@/lib/utils";
import { Columns3, Sparkles, Table2 } from "lucide-react";
import { useState } from "react";

const PREVIEW_ROWS = [
  {
    company: "Stripe",
    initials: "ST",
    avatarClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
    role: "Senior Frontend Engineer",
    location: "Remote",
    date: "10/12/2026",
    score: 94,
    status: "Offer",
    badge:
      "bg-emerald-500/15 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
  },
  {
    company: "Linear",
    initials: "LI",
    avatarClass: "bg-violet-500/15 text-violet-600 dark:text-violet-300",
    role: "Product Engineer",
    location: "Tel-Aviv / Hybrid",
    date: "08/12/2026",
    score: 91,
    status: "Interview",
    badge:
      "bg-violet-500/15 text-violet-700 ring-violet-500/25 dark:text-violet-300",
  },
  {
    company: "Vercel",
    initials: "VC",
    avatarClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    role: "Full-Stack Developer",
    location: "Remote",
    date: "04/12/2026",
    score: 88,
    status: "Assessment",
    badge:
      "bg-amber-500/15 text-amber-700 ring-amber-500/25 dark:text-amber-300",
  },
  {
    company: "Figma",
    initials: "FG",
    avatarClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    role: "Design Systems Engineer",
    location: "London",
    date: "01/12/2026",
    score: 84,
    status: "Applied",
    badge: "bg-sky-500/15 text-sky-700 ring-sky-500/25 dark:text-sky-300",
  },
];

const BOARD_COLUMNS = [
  {
    status: "Applied",
    accent: "border-t-sky-500/80",
    dot: "bg-sky-500",
    items: [PREVIEW_ROWS[3]],
  },
  {
    status: "Assessment",
    accent: "border-t-amber-500/80",
    dot: "bg-amber-500",
    items: [PREVIEW_ROWS[2]],
  },
  {
    status: "Interview",
    accent: "border-t-violet-500/80",
    dot: "bg-violet-500",
    items: [PREVIEW_ROWS[1]],
  },
  {
    status: "Offer",
    accent: "border-t-emerald-500/80",
    dot: "bg-emerald-500",
    items: [PREVIEW_ROWS[0]],
  },
];

export default function LandingPreviewMockup() {
  const [view, setView] = useState<"table" | "board">("table");

  return (
    <div className="border-border/80 bg-card/95 surface-elevated mt-10 w-full max-w-4xl overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl sm:mt-14">
      {/* Window Chrome */}
      <div className="bg-muted/60 border-border/70 flex items-center justify-between gap-2 border-b px-3.5 py-2.5 sm:px-4">
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-rose-400/90" />
          <span className="size-2.5 rounded-full bg-amber-400/90" />
          <span className="size-2.5 rounded-full bg-emerald-400/90" />
        </div>
        <span className="text-muted-foreground hidden truncate text-xs font-medium sm:inline">
          JobTrack — Applications Pipeline
        </span>
        <div
          role="group"
          aria-label="Preview mode"
          className="bg-background/80 border-border/80 inline-flex items-center rounded-md border p-0.5 text-[11px]"
        >
          <button
            type="button"
            onClick={() => setView("table")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors",
              view === "table"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Table2 className="size-3" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setView("board")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors",
              view === "board"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Columns3 className="size-3" />
            Board
          </button>
        </div>
      </div>

      <div className="p-3.5 sm:p-6">
        {/* Mini KPI row */}
        <div className="mb-3.5 grid grid-cols-2 gap-2.5 sm:mb-4 sm:grid-cols-4 sm:gap-3">
          {[
            { label: "Total", value: "24", dot: "bg-primary" },
            { label: "In Progress", value: "11", dot: "bg-sky-500" },
            { label: "Interviews", value: "5", dot: "bg-violet-500" },
            { label: "Offers", value: "2", dot: "bg-emerald-500" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-background/80 border-border/70 rounded-lg border px-3 py-2 text-left sm:py-2.5"
            >
              <div className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", kpi.dot)} />
                <p className="text-muted-foreground text-[11px] font-medium">
                  {kpi.label}
                </p>
              </div>
              <p className="mt-0.5 text-lg font-bold tabular-nums">
                {kpi.value}
              </p>
            </div>
          ))}
        </div>

        {view === "table" ? (
          <div className="border-border/70 divide-border/50 divide-y overflow-hidden rounded-lg border text-left">
            {PREVIEW_ROWS.map((row) => (
              <div
                key={row.company}
                className="bg-card hover:bg-muted/30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-xs transition-colors sm:grid-cols-[1.35fr_1.4fr_0.9fr_84px_auto] sm:gap-3 sm:px-3.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
                      row.avatarClass,
                    )}
                  >
                    {row.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold">
                        {row.company}
                      </span>
                      <span className="bg-emerald-500/12 inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                        <Sparkles className="size-2.5" />
                        {row.score}%
                      </span>
                    </div>
                    <p className="text-muted-foreground truncate text-[11px] sm:hidden">
                      {row.role}
                    </p>
                  </div>
                </div>
                <span className="text-muted-foreground hidden truncate sm:block">
                  {row.role}
                </span>
                <span className="text-muted-foreground hidden truncate sm:block">
                  {row.location}
                </span>
                <span className="text-muted-foreground hidden tabular-nums sm:block">
                  {row.date}
                </span>
                <span
                  className={`inline-flex shrink-0 justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset sm:px-2.5 ${row.badge}`}
                >
                  {row.status}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2 lg:grid-cols-4">
            {BOARD_COLUMNS.map((col) => (
              <div
                key={col.status}
                className={cn(
                  "bg-muted/40 border-border/70 rounded-xl border border-t-2 p-2.5",
                  col.accent,
                )}
              >
                <div className="mb-2 flex items-center justify-between px-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                    <span className={cn("size-1.5 rounded-full", col.dot)} />
                    {col.status}
                  </span>
                  <span className="text-muted-foreground bg-background rounded-full border px-1.5 py-0.2 text-[10px] tabular-nums">
                    {col.items.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {col.items.map((item) => (
                    <div
                      key={item.company}
                      className="bg-card border-border/70 rounded-lg border p-2.5 shadow-2xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded text-[10px] font-bold",
                            item.avatarClass,
                          )}
                        >
                          {item.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">
                            {item.company}
                          </p>
                          <p className="text-muted-foreground truncate text-[11px]">
                            {item.role}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-muted-foreground truncate">
                          {item.location}
                        </span>
                        <span className="bg-emerald-500/12 inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                          <Sparkles className="size-2.5" />
                          {item.score}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
