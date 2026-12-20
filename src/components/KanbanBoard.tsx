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
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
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
  const [activeMobileStatus, setActiveMobileStatus] =
    useState<ApplicationStatus>(POSSIBLE_APPLICATION_STATUSES[0]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const modals = useApplicationModals(applications);
  const { optimisticStatuses, moveApplicationToStatus } =
    useOptimisticStatusMove(applications);

  const handleDrop = async (targetStatus: ApplicationStatus) => {
    setDragOverStatus(null);
    if (!draggedId) return;

    const app = applications.find((a) => a.id === draggedId);
    setDraggedId(null);
    if (!app) return;

    await moveApplicationToStatus(app, targetStatus);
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

      {/* Swipeable snap-scroll board on mobile, responsive grid on tablet/desktop */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="from-background pointer-events-none absolute inset-y-0 left-0 z-10 w-4 bg-gradient-to-r to-transparent md:hidden"
        />
        <div
          aria-hidden="true"
          className="from-background pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l to-transparent md:hidden"
        />
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-3 2xl:grid-cols-6">
          {POSSIBLE_APPLICATION_STATUSES.map((status) => {
            const columnApps = applications
              .filter(
                (app) => (optimisticStatuses[app.id] ?? app.status) === status,
              )
              .sort((a, b) => Number(b.pinned) - Number(a.pinned));

            const isOver = dragOverStatus === status;

            return (
              <div
                key={status}
                ref={(el) => {
                  columnRefs.current[status] = el;
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStatus !== status) setDragOverStatus(status);
                }}
                onDragLeave={(e) => {
                  if (
                    dragOverStatus === status &&
                    !e.currentTarget.contains(e.relatedTarget as Node | null)
                  ) {
                    setDragOverStatus(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(status);
                }}
                className={cn(
                  "bg-muted/40 border-border/70 flex min-h-[300px] w-[84vw] max-w-[320px] shrink-0 snap-center flex-col rounded-xl border border-t-2 p-3 transition-colors md:min-h-[380px] md:w-auto md:max-w-none",
                  COLUMN_TOP_ACCENT[status.toLowerCase()],
                  isOver && "border-primary bg-primary/5 ring-primary/20 ring-2",
                )}
              >
                <div className="bg-muted/40 sticky top-0 z-10 mb-3 flex items-center justify-between px-1 py-0.5 backdrop-blur-xs">
                  <div
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                      STATUS_COLORS[status.toLowerCase()],
                    )}
                  >
                    {STATUS_ICONS[status.toLowerCase()]}
                    <span>{status}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {status === "To Apply" && (
                      <button
                        type="button"
                        onClick={() => setIsAddOpen(true)}
                        title="Quick add application"
                        aria-label="Quick add application"
                        className="text-muted-foreground hover:bg-background hover:text-foreground flex size-6 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors hover:border-border"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    )}
                    <span className="bg-background text-muted-foreground rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
                      {columnApps.length}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  {columnApps.length === 0 ? (
                    <div className="border-border/60 text-muted-foreground flex flex-1 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs">
                      <span className="hidden md:inline">
                        Drop an application here
                      </span>
                      <span className="md:hidden">
                        No applications in {status}
                      </span>
                    </div>
                  ) : (
                    columnApps.map((app) => (
                      <KanbanCard
                        key={app.id}
                        app={app}
                        currentStatus={
                          optimisticStatuses[app.id] ??
                          (app.status as ApplicationStatus)
                        }
                        currency={currency}
                        isDragged={draggedId === app.id}
                        onDragStart={() => setDraggedId(app.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStatus(null);
                        }}
                        onView={modals.openDetail}
                        onPin={handlePin}
                        onMoveStatus={moveApplicationToStatus}
                        onEdit={modals.openEdit}
                        onDelete={modals.openDelete}
                      />
                    ))
                  )}
                  {isOver && columnApps.length > 0 && (
                    <div className="border-primary/50 bg-primary/8 text-primary flex items-center justify-center rounded-lg border border-dashed py-3 text-xs font-medium">
                      Drop to move to {status}
                    </div>
                  )}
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
