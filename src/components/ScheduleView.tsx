"use client";
import { resetLastStatusChangeDate } from "@/app/actions/application";
import { Calendar } from "@/components/ui/calendar";
import { getDaysSince } from "@/lib/date.utils";
import type { Application as PrismaApplication } from "@prisma/client";
import { formatDuration, intervalToDuration, isToday } from "date-fns";
import {
  Calendar as CalendarIcon,
  Clock,
  ClockAlert,
  Timer,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import { Button } from "./ui/button";

const SKIP_NO_RESPONSE_STATUSES = new Set(["to apply", "rejected", "offer"]);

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
    return applications.filter((application) => {
      if (SKIP_NO_RESPONSE_STATUSES.has(application.status.toLowerCase())) {
        return false;
      }
      const daysSinceLastStatusChange = application.lastStatusChangeDate
        ? getDaysSince(application.lastStatusChangeDate)
        : 0;
      return daysSinceLastStatusChange > 7;
    });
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
    <div className="mx-2 flex h-[95dvh] flex-col">
      <Calendar
        mode="single"
        className="w-full rounded-md border"
        components={{
          Day: ({ modifiers, children, className, ...props }) => {
            const hasInterview = Boolean(modifiers.interview);
            return (
              <td {...props} className={`relative ${className ?? ""}`}>
                {children}
                {hasInterview && (
                  <span className="absolute bottom-1 left-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-purple-500" />
                )}
              </td>
            );
          },
        }}
        modifiers={{
          interview: interviewDates,
        }}
      />

      <h2 className="my-2 text-center text-lg font-bold">Updates</h2>
      {mergedApplications.length === 0 ? (
        <p className="text-center text-gray-500">No updates to show.</p>
      ) : (
        <ul className="flex-grow overflow-auto pr-1">
          {mergedApplications.map((application) => {
            const interviewDateObj = application.interviewDate
              ? new Date(application.interviewDate)
              : null;
            const remainingText =
              interviewDateObj &&
              isToday(interviewDateObj) &&
              interviewDateObj > new Date()
                ? formatDuration(
                    intervalToDuration({
                      start: new Date(),
                      end: interviewDateObj,
                    }),
                    { format: ["hours", "minutes"] },
                  ) || "< 1 minute"
                : null;

            return (
              <li
                key={application.id}
                className={`my-2 flex w-full items-center justify-between rounded-md border p-4 ${
                  application.status === "Interview"
                    ? "bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300"
                    : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300"
                }`}
              >
                <div>
                  <p className="font-semibold break-all">
                    {application.company} - {application.position}
                  </p>
                  {application.status === "Interview" && interviewDateObj && (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1 text-xs">
                        <CalendarIcon className="h-3 w-3" />
                        <span>{formatDayMonthYear(interviewDateObj)}</span>
                        {isToday(interviewDateObj) && (
                          <span className="text-xs text-red-600 dark:text-red-400">
                            (Today)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-xs">
                        <Clock className="h-3 w-3" />
                        <span>{formatTime(interviewDateObj)}</span>
                        {remainingText && (
                          <span className="text-red-600 dark:text-red-400">
                            ({remainingText} remaining)
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {application.status !== "Interview" &&
                    application.lastStatusChangeDate && (
                      <div className="flex items-center gap-1 text-xs">
                        <ClockAlert className="h-3 w-3" />
                        {getDaysSince(application.lastStatusChangeDate)} days
                        since last status change
                      </div>
                    )}
                  {application.status !== "Interview" && (
                    <div className="mt-2 flex gap-2 sm:flex-row sm:gap-2">
                      <Button
                        onClick={(event) =>
                          handleWaitMore(event, application.id)
                        }
                        disabled={resettingId === application.id}
                        variant="secondary"
                        size="sm"
                        className="text-xs text-red-500"
                      >
                        <Timer className="h-4 w-4" />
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
                        className="text-xs"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
                <p className="text-xs break-all">{application.location}</p>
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
