"use client";
import { resetLastStatusChangeDate } from "@/app/actions/application";
import { Calendar } from "@/components/ui/calendar";
import { getDaysSinceUpdate, isApplicationStale } from "@/lib/stale-applications";
import type { Application as PrismaApplication } from "@prisma/client";
import { formatDuration, intervalToDuration, isToday } from "date-fns";
import {
  Calendar as CalendarIcon,
  CalendarCheck2,
  Clock,
  ClockAlert,
  MapPin,
  Timer,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import type { Day as DayPickerDay } from "react-day-picker";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import { Button } from "./ui/button";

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

function ScheduleCalendarDay({
  modifiers,
  children,
  className,
  ...props
}: ComponentProps<typeof DayPickerDay>) {
  const hasInterview = Boolean(modifiers.interview);
  return (
    <td {...props} className={`relative ${className ?? ""}`}>
      {children}
      {hasInterview && (
        <span className="absolute bottom-1 left-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-purple-500" />
      )}
    </td>
  );
}

const SCHEDULE_CALENDAR_COMPONENTS = {
  Day: ScheduleCalendarDay,
};

export default function ScheduleView({
  applications,
}: {
  applications: PrismaApplication[];
}) {
  const router = useRouter();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingApplication, setDeletingApplication] =
    useState<PrismaApplication | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const handleDeleteClick = (app: PrismaApplication) => {
    setDeletingApplication(app);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteModalClose = () => {
    setIsDeleteModalOpen(false);
    setDeletingApplication(null);
  };

  const handleWaitMore = async (
    event: React.MouseEvent,
    applicationId: string,
  ) => {
    event.stopPropagation();
    setResettingId(applicationId);
    try {
      const result = await resetLastStatusChangeDate(applicationId);
      if (result.success) {
        toast.success("Follow-up timer reset.");
        router.refresh();
      } else {
        toast.error(result.error || "Failed to reset timer.");
      }
    } catch {
      toast.error("Failed to reset timer.");
    } finally {
      setResettingId(null);
    }
  };

  const interviewApplications = useMemo(() => {
    return applications.filter(
      (application) =>
        application.status === "Interview" && Boolean(application.interviewDate),
    );
  }, [applications]);

  const interviewDates = useMemo(() => {
    return interviewApplications.map(
      (application) => new Date(application.interviewDate as Date),
    );
  }, [interviewApplications]);

  const upcomingInterviews = useMemo(() => {
    const now = Date.now();
    return applications
      .filter(
        (application) =>
          application.status === "Interview" &&
          application.interviewDate &&
          new Date(application.interviewDate).getTime() >= now,
      )
      .sort(
        (a, b) =>
          new Date(a.interviewDate!).getTime() -
          new Date(b.interviewDate!).getTime(),
      );
  }, [applications]);

  const noResponseApplications = useMemo(() => {
    const now = new Date();
    return applications.filter((application) =>
      isApplicationStale(application, now),
    );
  }, [applications]);

  const mergedApplications = useMemo(() => {
    const combined = [...upcomingInterviews, ...noResponseApplications];
    const uniqueApplications = Array.from(
      new Map(combined.map((app) => [app.id, app])).values(),
    );

    return uniqueApplications.sort((a, b) => {
      const dateA = a.interviewDate
        ? new Date(a.interviewDate)
        : a.lastStatusChangeDate
          ? new Date(a.lastStatusChangeDate)
          : null;
      const dateB = b.interviewDate
        ? new Date(b.interviewDate)
        : b.lastStatusChangeDate
          ? new Date(b.lastStatusChangeDate)
          : null;

      if (dateA && dateB) {
        return dateA.getTime() - dateB.getTime();
      }
      if (dateA) return -1;
      if (dateB) return 1;

      return (
        a.company.localeCompare(b.company) ||
        a.position.localeCompare(b.position)
      );
    });
  }, [upcomingInterviews, noResponseApplications]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
      <Calendar
        mode="single"
        className="mx-auto w-full max-w-[330px] shrink-0 rounded-lg border"
        components={SCHEDULE_CALENDAR_COMPONENTS}
        modifiers={{
          interview: interviewDates,
        }}
      />

      <h2 className="mt-4 mb-2 text-center text-base font-bold sm:text-lg">
        Updates
      </h2>
      {mergedApplications.length === 0 ? (
        <div className="bg-muted/35 border-border/70 mt-1 flex flex-col items-center rounded-xl border border-dashed px-4 py-7 text-center">
          <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-full">
            <CalendarCheck2 className="size-5" />
          </div>
          <p className="mt-3 text-sm font-semibold">All caught up</p>
          <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
            No upcoming interviews or overdue follow-ups right now.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5 pb-2">
          {mergedApplications.map((application) => {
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
              hasUpcomingInterview &&
              interviewDateObj &&
              isToday(interviewDateObj)
                ? formatDuration(
                    intervalToDuration({
                      start: now,
                      end: interviewDateObj,
                    }),
                    { format: ["hours", "minutes"] },
                  ) || "< 1 minute"
                : null;

            return (
              <li
                key={application.id}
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
                      <span className="tabular-nums">
                        {formatTime(interviewDateObj)}
                      </span>
                      {remainingText && (
                        <span className="text-red-600 dark:text-red-300">
                          ({remainingText} left)
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {isStale && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <ClockAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {getDaysSinceUpdate(application, now)} days since last
                      status change
                    </span>
                  </div>
                )}

                {isStale && (
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Button
                      onClick={(event) =>
                        handleWaitMore(event, application.id)
                      }
                      disabled={resettingId === application.id}
                      variant="secondary"
                      size="sm"
                      className="h-8 flex-1 text-xs text-red-600 dark:text-red-400"
                    >
                      <Timer className="h-3.5 w-3.5" />
                      {resettingId === application.id
                        ? "Resetting..."
                        : "Wait More"}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleDeleteClick(application);
                      }}
                      className="h-8 flex-1 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <DeleteApplicationModal
        isOpen={isDeleteModalOpen}
        onClose={handleDeleteModalClose}
        applicationId={deletingApplication?.id || ""}
      />
    </div>
  );
}
