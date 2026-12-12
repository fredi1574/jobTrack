"use client";
import { toggleApplicationPin } from "@/app/actions/application";
import { addInterviewToCalendar } from "@/lib/calendar";
import { getDaysSince } from "@/lib/date.utils";
import { cn, getAccordionContentStyling } from "@/lib/utils";
import { Application as PrismaApplication } from "@prisma/client";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import {
  Calendar,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  ClockAlert,
  MapPin,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { AccordionContent, AccordionItem } from "../ui/accordion";
import ApplicationActions from "./ApplicationActions";
import ApplicationDetails from "./ApplicationDetails";
import ApplicationURL from "./ApplicationURL";
import StatusDropdown from "./StatusDropdown";
import InterviewTooltip from "./tooltips/InterviewTooltip";
import NoResponseWarningTooltip from "./tooltips/NoResponseWarningTooltip";

const SKIP_NO_RESPONSE_STATUSES = new Set(["to apply", "rejected", "offer"]);

interface ApplicationAccordionItemProps {
  application: PrismaApplication;
  onEdit: (application: PrismaApplication) => void;
  onDelete: (application: PrismaApplication) => void;
}

function formatUtcDate(dateInput: Date | string): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "N/A";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function ApplicationAccordionItem({
  application,
  onEdit,
  onDelete,
}: ApplicationAccordionItemProps) {
  const accordionContentStyling = getAccordionContentStyling(
    application.status,
  );
  const { data: session } = useSession();

  const handlePinClick = async (event: React.MouseEvent) => {
    event.stopPropagation();
    const result = await toggleApplicationPin(application.id);
    if (result.success) {
      toast.success(
        result.pinned ? "Application pinned" : "Application unpinned",
      );
    } else {
      toast.error(result.error || "Failed to update pin.");
    }
  };

  const handleAddToCalendar = (event: React.MouseEvent) => {
    event.stopPropagation();
    addInterviewToCalendar(application, session);
  };

  const formattedDate = application.appliedAt
    ? formatUtcDate(application.appliedAt)
    : "N/A";

  const daysSinceLastStatusChange = application.lastStatusChangeDate
    ? getDaysSince(application.lastStatusChangeDate)
    : 0;

  const skipNoResponse = SKIP_NO_RESPONSE_STATUSES.has(
    application.status.toLowerCase(),
  );
  const showNoResponseWarning =
    !skipNoResponse && daysSinceLastStatusChange > 7;

  const formattedInterviewShort =
    application.status === "Interview" && application.interviewDate
      ? formatUtcDate(application.interviewDate)
      : null;

  return (
    <AccordionItem
      value={application.id}
      className="bg-card hover:bg-muted/40 border-b-0 transition-colors"
    >
      <AccordionPrimitive.Header className="flex w-full flex-col gap-2 px-3.5 py-3 sm:grid sm:grid-cols-[24px_minmax(0,1fr)_136px_52px_36px] sm:items-center sm:gap-3 sm:px-4">
        {/* Mobile Row 1 / Desktop Cols 1-3 via sm:contents */}
        <div className="flex w-full items-start gap-2 sm:contents">
          {/* Column 1: Pin button (not nested inside AccordionTrigger) */}
          <button
            type="button"
            onClick={handlePinClick}
            aria-label={
              application.pinned ? "Unpin application" : "Pin application"
            }
            className="text-muted-foreground hover:text-primary -ml-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors sm:ml-0 sm:size-6"
          >
            <Pin
              className={cn(
                "size-4 transition-transform",
                application.pinned && "text-primary fill-primary rotate-45",
              )}
            />
          </button>

          {/* Column 2: Expandable Row Summary Trigger */}
          <AccordionPrimitive.Trigger className="group flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left text-sm outline-none sm:grid sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)_92px] sm:items-center sm:gap-3">
            {/* Mobile stacked title */}
            <div className="min-w-0 flex-1 py-0.5 sm:hidden">
              <p className="truncate font-semibold" title={application.company}>
                {application.company}
              </p>
              <p
                className="text-muted-foreground mt-0.5 truncate text-xs"
                title={application.position}
              >
                {application.position}
              </p>
            </div>

            {/* Desktop aligned columns */}
            <span
              className="hidden truncate font-semibold sm:block"
              title={application.company}
            >
              {application.company}
            </span>
            <span
              className="text-foreground/85 hidden truncate sm:block"
              title={application.position}
            >
              {application.position}
            </span>
            <span
              className="text-muted-foreground hidden truncate sm:block"
              title={application.location}
            >
              {application.location}
            </span>
            <span className="text-muted-foreground hidden text-xs tabular-nums sm:block">
              {formattedDate}
            </span>
          </AccordionPrimitive.Trigger>

          {/* Column 3: Status Pill Dropdown */}
          <div className="flex shrink-0 items-center justify-center">
            <StatusDropdown application={application} />
          </div>
        </div>

        {/* Column 4: Alert / URL Indicators (Desktop) */}
        <div className="hidden items-center justify-center gap-1.5 sm:flex">
          {application.status === "Interview" && application.interviewDate ? (
            <InterviewTooltip interviewDate={application.interviewDate} />
          ) : showNoResponseWarning ? (
            <NoResponseWarningTooltip
              daysSinceLastStatusChange={daysSinceLastStatusChange}
              applicationId={application.id}
            />
          ) : null}
          <ApplicationURL applicationUrl={application.url} />
        </div>

        {/* Column 5: Actions Menu (Desktop) */}
        <div className="hidden shrink-0 items-center justify-end sm:flex">
          <ApplicationActions
            application={application}
            onEdit={onEdit}
            onDelete={onDelete}
            onAddToCalendar={handleAddToCalendar}
          />
        </div>

        {/* Mobile Row 2: Rich Meta, Alert Badges, Job Link & Expand Chevron */}
        <div className="flex w-full items-center justify-between gap-2 pl-7 text-xs sm:hidden">
          <AccordionPrimitive.Trigger className="text-muted-foreground flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-1 text-left outline-none">
            {application.location && (
              <span className="inline-flex max-w-[140px] items-center gap-1 truncate">
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{application.location}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="size-3 shrink-0" />
              {formattedDate}
            </span>
            {formattedInterviewShort ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/12 px-2 py-0.5 text-[11px] font-medium text-purple-700 dark:text-purple-300">
                <CalendarClock className="size-3 shrink-0" />
                {formattedInterviewShort}
              </span>
            ) : showNoResponseWarning ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <ClockAlert className="size-3 shrink-0" />
                {daysSinceLastStatusChange}d quiet
              </span>
            ) : null}
          </AccordionPrimitive.Trigger>

          <div className="flex shrink-0 items-center gap-1">
            <ApplicationURL applicationUrl={application.url} />
            <AccordionPrimitive.Trigger
              aria-label="Toggle application details"
              className="text-muted-foreground hover:bg-accent flex size-8 cursor-pointer items-center justify-center rounded-md transition-transform [&[data-state=open]>svg]:rotate-180"
            >
              <ChevronDown className="size-4 transition-transform duration-200" />
            </AccordionPrimitive.Trigger>
          </div>
        </div>
      </AccordionPrimitive.Header>

      <AccordionContent
        className={`border-border/60 border-t px-3.5 pt-3 pb-4 text-sm sm:px-4 ${accordionContentStyling}`}
      >
        <ApplicationDetails application={application} />
        <div className="mt-4 flex flex-wrap justify-end gap-2 pt-2 sm:hidden">
          {application.status === "Interview" && application.interviewDate && (
            <button
              type="button"
              onClick={handleAddToCalendar}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-purple-500/12 px-3 text-xs font-medium text-purple-700 transition-colors hover:bg-purple-500/20 dark:text-purple-300"
            >
              <CalendarPlus className="size-3.5" />
              Add to Calendar
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(application)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-blue-500/12 px-3.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-500/20 dark:text-blue-400"
          >
            <Pencil className="size-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(application)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-rose-500/12 px-3.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/20 dark:text-rose-400"
          >
            <Trash2 className="size-3.5" />
            Delete
          </button>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
