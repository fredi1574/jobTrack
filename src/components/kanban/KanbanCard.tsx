"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getMatchScoreBadgeClass,
  parseAgentMatchMeta,
} from "@/lib/agent-match";
import { POSSIBLE_APPLICATION_STATUSES, STATUS_ICONS } from "@/lib/constants";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
import { formatUtcShortDate } from "@/lib/date.utils";
import { isApplicationStale } from "@/lib/stale-applications";
import { cn } from "@/lib/utils";
import { ApplicationStatus } from "@/types/application";
import { Application as PrismaApplication } from "@prisma/client";
import {
  ArrowRightLeft,
  Calendar,
  Check,
  ExternalLink,
  FileText,
  MapPin,
  Pencil,
  Pin,
  Sparkles,
  Trash2,
} from "lucide-react";
import CompanyAvatar from "../CompanyAvatar";

interface KanbanCardProps {
  app: PrismaApplication;
  currentStatus: ApplicationStatus;
  currency: CurrencyCode;
  isDragged: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onView: (app: PrismaApplication) => void;
  onPin: (app: PrismaApplication) => void;
  onMoveStatus: (app: PrismaApplication, status: ApplicationStatus) => void;
  onEdit: (app: PrismaApplication) => void;
  onDelete: (app: PrismaApplication) => void;
}

export default function KanbanCard({
  app,
  currentStatus,
  currency,
  isDragged,
  onDragStart,
  onDragEnd,
  onView,
  onPin,
  onMoveStatus,
  onEdit,
  onDelete,
}: KanbanCardProps) {
  const matchMeta = parseAgentMatchMeta(app.notes);
  const isStale = isApplicationStale(app);

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onClick={() => onView(app)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onView(app);
        }
      }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "bg-card border-border/80 surface-elevated focus-visible:ring-ring group min-w-0 cursor-pointer overflow-hidden rounded-lg border p-3 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:outline-none md:cursor-grab md:active:cursor-grabbing",
        isDragged && "scale-[0.98] rotate-[1deg] opacity-50 shadow-lg",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <CompanyAvatar
            company={app.company}
            url={app.url}
            size="sm"
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold" title={app.company}>
                {app.company}
              </p>
              {isStale && (
                <span
                  title="No status change in over 7 days"
                  className="size-1.5 shrink-0 rounded-full bg-amber-500"
                />
              )}
            </div>
            <p
              className="text-muted-foreground truncate text-xs"
              title={app.position}
            >
              {app.position}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPin(app);
          }}
          aria-label={app.pinned ? "Unpin" : "Pin"}
          className="text-muted-foreground hover:text-primary -mt-1 -mr-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md"
        >
          <Pin
            className={cn(
              "size-3.5 transition-transform",
              app.pinned && "text-primary fill-primary rotate-45",
            )}
          />
        </button>
      </div>

      {matchMeta && (
        <div className="mt-2">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
              getMatchScoreBadgeClass(matchMeta.score),
            )}
          >
            <Sparkles className="size-2.5" />
            {matchMeta.score}% fit
          </span>
        </div>
      )}

      <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        {app.location && (
          <span className="inline-flex max-w-[150px] items-center gap-1 truncate">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{app.location}</span>
          </span>
        )}
        {app.appliedAt && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="size-3 shrink-0" />
            {formatUtcShortDate(app.appliedAt)}
          </span>
        )}
      </div>

      {app.salary != null && app.salary > 0 && (
        <p className="text-foreground/80 mt-1.5 text-xs font-medium tabular-nums">
          {formatSalary(app.salary, currency)}
        </p>
      )}

      <div
        className="border-border/60 mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Move ${app.company} to another status`}
              className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors"
            >
              <ArrowRightLeft className="size-3" />
              <span>Move</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-40 p-1">
            {POSSIBLE_APPLICATION_STATUSES.map((statusOption) => (
              <DropdownMenuItem
                key={statusOption}
                disabled={currentStatus === statusOption}
                onSelect={() => onMoveStatus(app, statusOption)}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium"
              >
                <span className="flex items-center gap-2">
                  {STATUS_ICONS[statusOption.toLowerCase()]}
                  {statusOption}
                </span>
                {currentStatus === statusOption && (
                  <Check className="text-primary size-3.5" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex shrink-0 items-center gap-0.5">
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
              title="Open job link"
              aria-label="Open job link"
              className="text-muted-foreground hover:text-primary hover:bg-accent flex size-7 items-center justify-center rounded-md transition-colors"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={() => onEdit(app)}
            title="Edit application"
            aria-label="Edit application"
            className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(app)}
            title="Delete application"
            aria-label="Delete application"
            className="text-muted-foreground flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
