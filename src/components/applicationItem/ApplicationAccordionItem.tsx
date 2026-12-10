"use client";
import { toggleApplicationPin } from "@/app/actions/application";
import { addInterviewToCalendar } from "@/lib/calendar";
import { getDaysSince } from "@/lib/date.utils";
import { cn, getAccordionContentStyling } from "@/lib/utils";
import { Application as PrismaApplication } from "@prisma/client";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown, Pencil, Pin, Trash2 } from "lucide-react";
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

  return (
    <AccordionItem
      value={application.id}
      className="bg-card hover:bg-muted/40 border-b-0 transition-colors"
    >
      <AccordionPrimitive.Header className="flex w-full items-center gap-2 px-3 py-3 sm:grid sm:grid-cols-[24px_minmax(0,1fr)_136px_52px_36px] sm:items-center sm:gap-3 sm:px-4">
        {/* Column 1: Pin button (not nested inside AccordionTrigger) */}
        <button
          type="button"
          onClick={handlePinClick}
          aria-label={application.pinned ? "Unpin application" : "Pin application"}
          className="text-muted-foreground hover:text-primary flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors"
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
          <div className="min-w-0 flex-1 sm:hidden">
            <p className="truncate font-semibold" title={application.company}>
              {application.company}
            </p>
            <p
              className="text-muted-foreground truncate text-xs"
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

        {/* Column 4: Alert / URL Indicators */}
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

        {/* Column 5: Actions Menu (desktop) + Mobile chevron hint */}
        <div className="flex shrink-0 items-center justify-end gap-1">
          <ApplicationActions
            application={application}
            onEdit={onEdit}
            onDelete={onDelete}
            onAddToCalendar={handleAddToCalendar}
          />
          <AccordionPrimitive.Trigger
            aria-label="Toggle application details"
            className="text-muted-foreground hover:bg-accent flex size-7 cursor-pointer items-center justify-center rounded-md transition-transform sm:hidden [&[data-state=open]>svg]:rotate-180"
          >
            <ChevronDown className="size-4 transition-transform duration-200" />
          </AccordionPrimitive.Trigger>
        </div>
      </AccordionPrimitive.Header>

      <AccordionContent
        className={`border-border/60 border-t px-4 pt-3 pb-4 text-sm ${accordionContentStyling}`}
      >
        <ApplicationDetails application={application} />
        <div className="mt-4 flex justify-end gap-2 pt-2 md:hidden">
          <button
            type="button"
            onClick={() => onEdit(application)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-blue-500/12 px-3 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-500/20 dark:text-blue-400"
          >
            <Pencil className="size-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(application)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-rose-500/12 px-3 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/20 dark:text-rose-400"
          >
            <Trash2 className="size-3" />
            Delete
          </button>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
