"use client";

import { Button } from "@/components/ui/button";
import {
  getDaysSinceUpdate,
  isApplicationStale,
} from "@/lib/stale-applications";
import type { Application as PrismaApplication } from "@prisma/client";
import { formatDuration, intervalToDuration, isToday } from "date-fns";
import {
  Calendar as CalendarIcon,
  Clock,
  ClockAlert,
  MapPin,
  Timer,
  Trash2,
} from "lucide-react";

function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function formatDayMonthYear(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

interface ScheduleUpdateItemProps {
  application: PrismaApplication;
  isResetting: boolean;
  onWaitMore: (event: React.MouseEvent, applicationId: string) => void;
  onDelete: (application: PrismaApplication) => void;
}

export function ScheduleUpdateItem({
  application,
  isResetting,
  onWaitMore,
  onDelete,
}: ScheduleUpdateItemProps) {
  const now = new Date();
  const interviewDateObj = application.interviewDate
    ? new Date(application.interviewDate)
    : null;
  const hasUpcomingInterview =
    application.status === "Interview" &&
    interviewDateObj !== null &&
    !Number.isNaN(interviewDateObj.getTime()) &&
    interviewDateObj.getTime() >= now.getTime();
  const isStale = isApplicationStale(application, now);
  const remainingText =
    hasUpcomingInterview && interviewDateObj && isToday(interviewDateObj)
      ? formatDuration(
          intervalToDuration({ start: now, end: interviewDateObj }),
          { format: ["hours", "minutes"] },
        ) || "< 1 minute"
      : null;

  return (
    <li
      className={`flex w-full flex-col gap-2 rounded-lg border p-3.5 ${
        hasUpcomingInterview
          ? "border-purple-200 bg-purple-100/80 text-purple-900 dark:border-purple-500/30 dark:bg-purple-500/20 dark:text-purple-200"
          : "border-red-200 bg-red-100/80 text-red-900 dark:border-red-500/30 dark:bg-red-500/20 dark:text-red-200"
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm leading-snug font-semibold break-words">
          {application.company} &ndash; {application.position}
        </p>
        {application.location && (
          <p className="mt-0.5 flex items-center gap-1 text-xs opacity-80">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{application.location}</span>
          </p>
        )}
      </div>

      {hasUpcomingInterview && interviewDateObj && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <div className="flex items-center gap-1">
            <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="tabular-nums">
              {formatDayMonthYear(interviewDateObj)}
            </span>
            {isToday(interviewDateObj) && (
              <span className="font-semibold text-red-600 dark:text-red-300">
                (Today)
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="tabular-nums">{formatTime(interviewDateObj)}</span>
            {remainingText && (
              <span className="text-red-600 dark:text-red-300">
                ({remainingText} left)
              </span>
            )}
          </div>
        </div>
      )}

      {isStale && (
        <>
          <div className="flex items-center gap-1.5 text-xs">
            <ClockAlert className="h-3.5 w-3.5 shrink-0" />
            <span>
              {getDaysSinceUpdate(application, now)} days since last status
              change
            </span>
          </div>

          <div className="mt-1 flex flex-wrap gap-2">
            <Button
              onClick={(event) => onWaitMore(event, application.id)}
              disabled={isResetting}
              variant="secondary"
              size="sm"
              className="h-8 flex-1 text-xs text-red-600 dark:text-red-400"
            >
              <Timer className="h-3.5 w-3.5" />
              {isResetting ? "Resetting..." : "Wait More"}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={(event) => {
                event.stopPropagation();
                onDelete(application);
              }}
              className="h-8 flex-1 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
