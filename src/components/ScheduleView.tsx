"use client";

import { resetLastStatusChangeDate } from "@/app/actions/application";
import { Calendar } from "@/components/ui/calendar";
import { isApplicationStale } from "@/lib/stale-applications";
import type { Application as PrismaApplication } from "@prisma/client";
import { CalendarCheck2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { useMemo, useState } from "react";
import type { Day as DayPickerDay } from "react-day-picker";
import { toast } from "sonner";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import { ScheduleUpdateItem } from "./schedule/ScheduleUpdateItem";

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

  const interviewDates = useMemo(
    () =>
      applications
        .filter((a) => a.status === "Interview" && Boolean(a.interviewDate))
        .map((a) => new Date(a.interviewDate as Date)),
    [applications],
  );

  const mergedApplications = useMemo(() => {
    const now = new Date();
    const nowMs = now.getTime();
    const upcomingInterviews = applications.filter(
      (a) =>
        a.status === "Interview" &&
        a.interviewDate &&
        new Date(a.interviewDate).getTime() >= nowMs,
    );
    const staleApps = applications.filter((a) => isApplicationStale(a, now));

    const unique = Array.from(
      new Map([...upcomingInterviews, ...staleApps].map((a) => [a.id, a])).values(),
    );

    return unique.sort((a, b) => {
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

      if (dateA && dateB) return dateA.getTime() - dateB.getTime();
      if (dateA) return -1;
      if (dateB) return 1;

      return (
        a.company.localeCompare(b.company) ||
        a.position.localeCompare(b.position)
      );
    });
  }, [applications]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
      <Calendar
        mode="single"
        className="mx-auto w-full max-w-[330px] shrink-0 rounded-lg border"
        components={SCHEDULE_CALENDAR_COMPONENTS}
        modifiers={{ interview: interviewDates }}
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
          {mergedApplications.map((application) => (
            <ScheduleUpdateItem
              key={application.id}
              application={application}
              isResetting={resettingId === application.id}
              onWaitMore={handleWaitMore}
              onDelete={handleDeleteClick}
            />
          ))}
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
