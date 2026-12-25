"use client";

import StatusDropdown from "@/components/applicationItem/StatusDropdown";
import {
  getMatchScoreBadgeClass,
  getMatchScoreCellStyle,
  parseAgentMatchMeta,
} from "@/lib/agent-match";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
import { formatUtcDate } from "@/lib/date.utils";
import { isApplicationStale } from "@/lib/stale-applications";
import { cn } from "@/lib/utils";
import type { Application as PrismaApplication } from "@prisma/client";
import {
  ExternalLink,
  FileText,
  MapPin,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import CompanyAvatar from "../CompanyAvatar";

interface ApplicationListRowProps {
  app: PrismaApplication;
  currency: CurrencyCode;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onView: (app: PrismaApplication) => void;
  onEdit: (app: PrismaApplication) => void;
  onDelete: (app: PrismaApplication) => void;
  onPinToggle: (e: React.MouseEvent, app: PrismaApplication) => void;
}

export default function ApplicationListRow({
  app,
  currency,
  isSelected,
  onSelect,
  onView,
  onEdit,
  onDelete,
  onPinToggle,
}: ApplicationListRowProps) {
  const matchMeta = parseAgentMatchMeta(app.notes);
  const isStale = isApplicationStale(app);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onView(app)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onView(app);
        }
      }}
      className={cn(
        "hover:bg-muted/35 focus-visible:ring-ring group cursor-pointer px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        isSelected && "bg-primary/5",
      )}
    >
      {/* Desktop Row */}
      <div className="hidden grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.2fr)_80px_140px_110px_156px] items-center gap-3 md:grid">
        <div
          className="flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            type="checkbox"
            aria-label={`Select ${app.company}`}
            checked={isSelected}
            onChange={() => onSelect(app.id)}
            className="accent-primary size-3.5 cursor-pointer rounded"
          />
        </div>

        {/* Company + Role + Monogram */}
        <div className="flex min-w-0 items-center gap-3">
          <CompanyAvatar company={app.company} url={app.url} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold">
                {app.company}
              </span>
              {isStale && (
                <span
                  title="No status change in over 7 days"
                  className="size-1.5 shrink-0 rounded-full bg-amber-500"
                />
              )}
            </div>
            <div className="text-muted-foreground flex items-center gap-2 text-xs">
              <span className="truncate">{app.position}</span>
              {app.salary != null && app.salary > 0 && (
                <span className="text-foreground/75 shrink-0 font-medium tabular-nums">
                  · {formatSalary(app.salary, currency)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Location */}
        <div className="text-muted-foreground truncate text-xs">
          {app.location || "—"}
        </div>

        {/* Fit Score */}
        <div>
          {matchMeta ? (
            (() => {
              const style = getMatchScoreCellStyle(matchMeta.score);
              return (
                <div
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md px-2 py-1.5",
                    style.cellClass,
                  )}
                >
                  <span className="text-center text-xs leading-none font-semibold tabular-nums">
                    {matchMeta.score}%
                  </span>
                  <div
                    className={cn(
                      "h-1 w-full overflow-hidden rounded-full",
                      style.trackClass,
                    )}
                  >
                    <div
                      className={cn("h-full rounded-full", style.barClass)}
                      style={{ width: `${matchMeta.score}%` }}
                    />
                  </div>
                </div>
              );
            })()
          ) : (
            <span className="text-muted-foreground block text-center text-xs">
              —
            </span>
          )}
        </div>

        {/* Status */}
        <div onClick={(e) => e.stopPropagation()}>
          <StatusDropdown application={app} />
        </div>

        {/* Applied Date */}
        <div className="text-muted-foreground text-xs tabular-nums">
          {formatUtcDate(app.appliedAt)}
        </div>

        {/* Quick Actions */}
        <div
          className="flex items-center justify-end gap-0.5 opacity-65 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          {app.resumeUrl && (
            <a
              href={app.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Tailored CV PDF"
              aria-label="Open Tailored CV"
              className="text-muted-foreground hover:text-primary hover:bg-accent flex size-7 items-center justify-center rounded-md transition-colors"
            >
              <FileText className="size-3.5" />
            </a>
          )}
          {app.url && (
            <a
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open job posting"
              aria-label="Open job link"
              className="text-muted-foreground hover:text-primary hover:bg-accent flex size-7 items-center justify-center rounded-md transition-colors"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={(e) => onPinToggle(e, app)}
            aria-label={app.pinned ? "Unpin" : "Pin"}
            className="text-muted-foreground hover:text-primary hover:bg-accent flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
          >
            <Pin
              className={cn(
                "size-3.5 transition-transform",
                app.pinned && "text-primary fill-primary rotate-45",
              )}
            />
          </button>
          <button
            type="button"
            onClick={() => onEdit(app)}
            aria-label="Edit application"
            className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(app)}
            aria-label="Delete application"
            className="text-muted-foreground flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Card Row */}
      <div className="space-y-2 md:hidden">
        <div className="flex items-start gap-2.5">
          <div className="pt-1" onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              aria-label={`Select ${app.company}`}
              checked={isSelected}
              onChange={() => onSelect(app.id)}
              className="accent-primary size-4 cursor-pointer rounded"
            />
          </div>
          <CompanyAvatar company={app.company} url={app.url} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold">
                {app.company}
              </span>
              {matchMeta && (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    getMatchScoreBadgeClass(matchMeta.score),
                  )}
                >
                  {matchMeta.score}%
                </span>
              )}
            </div>
            <p className="text-muted-foreground truncate text-xs">
              {app.position}
            </p>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <StatusDropdown application={app} />
          </div>
        </div>
        <div className="text-muted-foreground flex items-center justify-between pl-7 text-[11px]">
          <div className="flex items-center gap-2.5 truncate">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">{app.location}</span>
            </span>
            <span className="tabular-nums">{formatUtcDate(app.appliedAt)}</span>
          </div>
          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {app.resumeUrl && (
              <a
                href={app.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary inline-flex items-center gap-0.5 font-medium"
              >
                <FileText className="size-3" /> CV
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
