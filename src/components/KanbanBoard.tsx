"use client";

import { toggleApplicationPin } from "@/app/actions/application";
import { useApplicationModals } from "@/hooks/useApplicationModals";
import { useOptimisticStatusMove } from "@/hooks/useOptimisticStatusMove";
import {
  POSSIBLE_APPLICATION_STATUSES,
  STATUS_COLORS,
  STATUS_ICONS,
} from "@/lib/constants";
import { type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { ApplicationStatus } from "@/types/application";
import { Application as PrismaApplication } from "@prisma/client";
import { PanelLeftClose, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import ApplicationModals from "./applications/ApplicationModals";
import KanbanCard from "./kanban/KanbanCard";
import AddApplicationModal from "./modal/AddApplicationModal";

interface KanbanBoardProps {
  applications: PrismaApplication[];
  currency?: CurrencyCode;
}

const COLUMN_TOP_ACCENT: Record<string, string> = {
  "to apply": "border-t-indigo-500/70",
  applied: "border-t-sky-500/70",
  assessment: "border-t-amber-500/70",
  interview: "border-t-violet-500/70",
  offer: "border-t-emerald-500/70",
  rejected: "border-t-rose-500/70",
};

export default function KanbanBoard({
  applications,
  currency = "ILS",
}: KanbanBoardProps) {
  const router = useRouter();
  const columnRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeMobileStatus, setActiveMobileStatus] =
    useState<ApplicationStatus>(POSSIBLE_APPLICATION_STATUSES[0]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [manuallyExpanded, setManuallyExpanded] = useState<
    Record<string, boolean>
  >({});
  const [isAddOpen, setIsAddOpen] = useState(false);

  const modals = useApplicationModals(applications);
  const { optimisticStatuses, moveApplicationToStatus } =
    useOptimisticStatusMove(applications);

  const clearDragLeaveTimer = () => {
    if (dragLeaveTimerRef.current) {
      clearTimeout(dragLeaveTimerRef.current);
      dragLeaveTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (dragLeaveTimerRef.current) {
        clearTimeout(dragLeaveTimerRef.current);
      }
    };
  }, []);

  const handleDragOverColumn = (
    e: React.DragEvent<HTMLDivElement>,
    status: ApplicationStatus,
  ) => {
    e.preventDefault();
    clearDragLeaveTimer();
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleDragLeaveColumn = (
    e: React.DragEvent<HTMLDivElement>,
    status: ApplicationStatus,
  ) => {
    if (
      dragOverStatus === status &&
      !e.currentTarget.contains(e.relatedTarget as Node | null)
    ) {
      clearDragLeaveTimer();
      dragLeaveTimerRef.current = setTimeout(() => {
        setDragOverStatus((current) => (current === status ? null : current));
      }, 140);
    }
  };

  const handleDrop = async (targetStatus: ApplicationStatus) => {
    clearDragLeaveTimer();
    setDragOverStatus(null);
    if (!draggedId) return;

    const app = applications.find((a) => a.id === draggedId);
    setDraggedId(null);
    if (!app) return;

    setManuallyExpanded((prev) => {
      if (!prev[targetStatus]) return prev;
      const next = { ...prev };
      delete next[targetStatus];
      return next;
    });

    await moveApplicationToStatus(app, targetStatus);
  };

  const handleDragEnd = () => {
    clearDragLeaveTimer();
    setDraggedId(null);
    setDragOverStatus(null);
  };

  const toggleManualExpand = (status: ApplicationStatus, expand: boolean) => {
    setManuallyExpanded((prev) => {
      if (expand) return { ...prev, [status]: true };
      const next = { ...prev };
      delete next[status];
      return next;
    });
  };

  const handlePin = async (app: PrismaApplication) => {
    const result = await toggleApplicationPin(app.id);
    if (result.success) {
      toast.success(
        result.pinned ? "Application pinned" : "Application unpinned",
      );
      router.refresh();
    } else {
      toast.error(result.error || "Failed to update pin.");
    }
  };

  const scrollToColumn = (status: ApplicationStatus) => {
    setActiveMobileStatus(status);
    columnRefs.current[status]?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  };

  const isDragging = draggedId !== null;

  return (
    <>
      {/* Mobile Quick Column Jump Bar (< md) */}
      <div className="no-scrollbar -mx-4 mb-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 md:hidden">
        {POSSIBLE_APPLICATION_STATUSES.map((status) => {
          const count = applications.filter(
            (app) => (optimisticStatuses[app.id] ?? app.status) === status,
          ).length;
          const isActive = activeMobileStatus === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => scrollToColumn(status)}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                isActive
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "bg-card border-border text-muted-foreground",
              )}
            >
              {STATUS_ICONS[status.toLowerCase()]}
              <span>{status}</span>
              <span className="bg-muted text-foreground rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Swipeable snap-scroll board on mobile, collapsible horizontal track on desktop */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="from-background pointer-events-none absolute inset-y-0 left-0 z-10 w-4 bg-gradient-to-r to-transparent md:hidden"
        />
        <div
          aria-hidden="true"
          className="from-background pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l to-transparent md:hidden"
        />
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] md:mx-0 md:snap-none md:gap-4 md:px-0 md:pb-4">
          {POSSIBLE_APPLICATION_STATUSES.map((status) => {
            const columnApps = applications
              .filter(
                (app) => (optimisticStatuses[app.id] ?? app.status) === status,
              )
              .sort((a, b) => Number(b.pinned) - Number(a.pinned));

            const isEmpty = columnApps.length === 0;
            const isOver = dragOverStatus === status;
            const isManuallyOpen = Boolean(manuallyExpanded[status]);
            const isDesktopCollapsed = isEmpty && !isOver && !isManuallyOpen;

            return (
              <div
                key={status}
                ref={(el) => {
                  columnRefs.current[status] = el;
                }}
                onDragEnter={(e) => handleDragOverColumn(e, status)}
                onDragOver={(e) => handleDragOverColumn(e, status)}
                onDragLeave={(e) => handleDragLeaveColumn(e, status)}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(status);
                }}
                className={cn(
                  "bg-muted/40 border-border/70 flex min-h-[300px] w-[84vw] max-w-[320px] shrink-0 snap-center flex-col overflow-hidden rounded-xl border border-t-2 p-3 transition-[flex-grow,flex-basis,min-width,padding,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:min-h-[420px] md:w-auto md:max-w-none",
                  COLUMN_TOP_ACCENT[status.toLowerCase()],
                  isDesktopCollapsed
                    ? "md:min-w-[60px] md:shrink-0 md:grow-0 md:basis-[60px] md:px-2 md:py-3"
                    : "md:min-w-[280px] md:shrink-0 md:grow md:basis-[280px]",
                  isDesktopCollapsed &&
                    isDragging &&
                    "md:border-primary/50 md:bg-primary/[0.04] md:border-dashed",
                  isOver && "border-primary bg-primary/5 ring-primary/20 ring-2",
                )}
              >
                {/* Desktop Collapsed Vertical Strip */}
                {isDesktopCollapsed && (
                  <div
                    key={`collapsed-${status}`}
                    className="animate-in fade-in-0 zoom-in-95 hidden h-full flex-1 flex-col items-center justify-between gap-3 duration-200 md:flex"
                  >
                    <button
                      type="button"
                      onClick={() => toggleManualExpand(status, true)}
                      title={`Expand ${status} column (0 applications)`}
                      aria-label={`Expand ${status} column`}
                      className="hover:bg-background/70 flex w-full flex-1 cursor-pointer flex-col items-center gap-3 rounded-lg py-1.5 transition-colors"
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-full",
                          STATUS_COLORS[status.toLowerCase()],
                        )}
                      >
                        {STATUS_ICONS[status.toLowerCase()]}
                      </span>

                      <span className="bg-background text-muted-foreground rounded-full border px-1.5 py-0.5 text-[11px] font-medium tabular-nums">
                        0
                      </span>

                      <span
                        className={cn(
                          "text-muted-foreground mt-1 text-xs font-semibold tracking-wide whitespace-nowrap transition-colors [writing-mode:vertical-rl] rotate-180",
                          isDragging && "text-primary",
                        )}
                      >
                        {status}
                      </span>
                    </button>

                    {status === "To Apply" && (
                      <button
                        type="button"
                        onClick={() => setIsAddOpen(true)}
                        title="Quick add application"
                        aria-label="Quick add application"
                        className="text-muted-foreground hover:bg-background hover:text-foreground hover:border-border flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors"
                      >
                        <Plus className="size-4" />
                      </button>
                    )}
                  </div>
                )}

                {/* Expanded Column Content (always rendered on mobile, rendered on desktop when not collapsed) */}
                <div
                  key={`expanded-${status}-${isDesktopCollapsed ? "hidden" : "open"}`}
                  className={cn(
                    "animate-in fade-in-0 flex flex-1 flex-col duration-200",
                    isDesktopCollapsed && "md:hidden",
                  )}
                >
                  <div className="bg-muted/40 sticky top-0 z-10 mb-3 flex items-center justify-between gap-2 px-1 py-0.5 backdrop-blur-xs">
                    <div
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
                        STATUS_COLORS[status.toLowerCase()],
                      )}
                    >
                      {STATUS_ICONS[status.toLowerCase()]}
                      <span>{status}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {status === "To Apply" && (
                        <button
                          type="button"
                          onClick={() => setIsAddOpen(true)}
                          title="Quick add application"
                          aria-label="Quick add application"
                          className="text-muted-foreground hover:bg-background hover:text-foreground hover:border-border flex size-6 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      )}
                      {isEmpty && isManuallyOpen && (
                        <button
                          type="button"
                          onClick={() => toggleManualExpand(status, false)}
                          title={`Collapse empty ${status} column`}
                          aria-label={`Collapse ${status} column`}
                          className="text-muted-foreground hover:bg-background hover:text-foreground hover:border-border hidden size-6 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors md:flex"
                        >
                          <PanelLeftClose className="size-3.5" />
                        </button>
                      )}
                      <span className="bg-background text-muted-foreground rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
                        {columnApps.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {isEmpty ? (
                      <div
                        className={cn(
                          "animate-in fade-in-0 zoom-in-95 border-border/60 text-muted-foreground flex flex-1 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs duration-200 transition-colors",
                          isOver &&
                            "border-primary/60 bg-primary/8 text-primary font-medium",
                        )}
                      >
                        <span className="hidden md:inline">
                          {isOver
                            ? `Drop to move to ${status}`
                            : "Drop an application here"}
                        </span>
                        <span className="md:hidden">
                          No applications in {status}
                        </span>
                      </div>
                    ) : (
                      columnApps.map((app) => (
                        <div
                          key={app.id}
                          className="animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
                        >
                          <KanbanCard
                            app={app}
                            currentStatus={
                              optimisticStatuses[app.id] ??
                              (app.status as ApplicationStatus)
                            }
                            currency={currency}
                            isDragged={draggedId === app.id}
                            onDragStart={() => setDraggedId(app.id)}
                            onDragEnd={handleDragEnd}
                            onView={modals.openDetail}
                            onPin={handlePin}
                            onMoveStatus={moveApplicationToStatus}
                            onEdit={modals.openEdit}
                            onDelete={modals.openDelete}
                          />
                        </div>
                      ))
                    )}
                    {isOver && columnApps.length > 0 && (
                      <div className="animate-in fade-in-0 slide-in-from-bottom-1 border-primary/50 bg-primary/8 text-primary flex items-center justify-center rounded-lg border border-dashed py-3 text-xs font-medium duration-150">
                        Drop to move to {status}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ApplicationModals
        currency={currency}
        activeDetailApplication={modals.activeDetailApplication}
        editingApplication={modals.editingApplication}
        deletingApplication={modals.deletingApplication}
        onCloseDetail={modals.closeDetail}
        onOpenEdit={modals.openEdit}
        onCloseEdit={modals.closeEdit}
        onOpenDelete={modals.openDelete}
        onCloseDelete={modals.closeDelete}
      />

      <AddApplicationModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        currency={currency}
      />
    </>
  );
}
