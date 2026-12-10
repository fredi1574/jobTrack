"use client";
import {
  toggleApplicationPin,
  updateApplicationStatus,
} from "@/app/actions/application";
import {
  POSSIBLE_APPLICATION_STATUSES,
  STATUS_COLORS,
  STATUS_ICONS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ApplicationStatus } from "@/types/application";
import { Application as PrismaApplication } from "@prisma/client";
import {
  Calendar,
  ExternalLink,
  MapPin,
  Pencil,
  Pin,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import EditApplicationModal from "./modal/EditApplicationModal";

interface KanbanBoardProps {
  applications: PrismaApplication[];
}

function formatUtcShortDate(dateInput: Date | string | null): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}`;
}

export default function KanbanBoard({ applications }: KanbanBoardProps) {
  const router = useRouter();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [optimisticStatuses, setOptimisticStatuses] = useState<
    Record<string, ApplicationStatus>
  >({});
  const [editingApplication, setEditingApplication] =
    useState<PrismaApplication | null>(null);
  const [deletingApplication, setDeletingApplication] =
    useState<PrismaApplication | null>(null);

  const handleDrop = async (targetStatus: ApplicationStatus) => {
    setDragOverStatus(null);
    if (!draggedId) return;

    const app = applications.find((a) => a.id === draggedId);
    setDraggedId(null);
    if (!app) return;

    const currentStatus = optimisticStatuses[app.id] ?? app.status;
    if (currentStatus === targetStatus) return;

    setOptimisticStatuses((prev) => ({ ...prev, [app.id]: targetStatus }));

    try {
      const result = await updateApplicationStatus(app.id, targetStatus);
      if (result.success) {
        toast.success(`Moved ${app.company} to ${targetStatus}`);
        router.refresh();
      } else {
        setOptimisticStatuses((prev) => {
          const next = { ...prev };
          delete next[app.id];
          return next;
        });
        toast.error(result.error || "Failed to move application.");
      }
    } catch {
      setOptimisticStatuses((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });
      toast.error("Failed to move application.");
    }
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

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {POSSIBLE_APPLICATION_STATUSES.map((status) => {
          const columnApps = applications
            .filter((app) => (optimisticStatuses[app.id] ?? app.status) === status)
            .sort((a, b) => Number(b.pinned) - Number(a.pinned));

          const isOver = dragOverStatus === status;

          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStatus !== status) setDragOverStatus(status);
              }}
              onDragLeave={() => {
                if (dragOverStatus === status) setDragOverStatus(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(status);
              }}
              className={cn(
                "bg-muted/40 border-border/70 flex min-h-[380px] flex-col rounded-xl border p-3 transition-colors",
                isOver && "border-primary bg-primary/5 ring-primary/20 ring-2",
              )}
            >
              {/* Column Header */}
              <div className="mb-3 flex items-center justify-between px-1">
                <div
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                    STATUS_COLORS[status.toLowerCase()],
                  )}
                >
                  {STATUS_ICONS[status.toLowerCase()]}
                  <span>{status}</span>
                </div>
                <span className="bg-background text-muted-foreground rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
                  {columnApps.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex flex-1 flex-col gap-2.5">
                {columnApps.length === 0 ? (
                  <div className="border-border/60 text-muted-foreground flex flex-1 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs">
                    Drop an application here
                  </div>
                ) : (
                  columnApps.map((app) => (
                    <div
                      key={app.id}
                      draggable
                      onDragStart={() => setDraggedId(app.id)}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverStatus(null);
                      }}
                      className={cn(
                        "bg-card border-border/80 group cursor-grab rounded-lg border p-3 shadow-xs transition-all hover:border-primary/40 hover:shadow-sm active:cursor-grabbing",
                        draggedId === app.id && "opacity-50",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-sm font-semibold"
                            title={app.company}
                          >
                            {app.company}
                          </p>
                          <p
                            className="text-muted-foreground truncate text-xs"
                            title={app.position}
                          >
                            {app.position}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePin(app)}
                          aria-label={app.pinned ? "Unpin" : "Pin"}
                          className="text-muted-foreground hover:text-primary shrink-0 cursor-pointer p-0.5"
                        >
                          <Pin
                            className={cn(
                              "size-3.5 transition-transform",
                              app.pinned &&
                                "text-primary fill-primary rotate-45",
                            )}
                          />
                        </button>
                      </div>

                      <div className="text-muted-foreground mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                        {app.location && (
                          <span className="inline-flex max-w-[130px] items-center gap-1 truncate">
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

                      {app.salary && (
                        <p className="text-foreground/80 mt-1.5 text-xs font-medium tabular-nums">
                          ₪{app.salary.toLocaleString("en-IL")}
                        </p>
                      )}

                      <div className="border-border/60 mt-2.5 flex items-center justify-end gap-1 border-t pt-2">
                        {app.url && (
                          <a
                            href={app.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open job link"
                            className="text-muted-foreground hover:text-primary hover:bg-accent rounded p-1 transition-colors"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingApplication(app)}
                          aria-label="Edit application"
                          className="text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer rounded p-1 transition-colors"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingApplication(app)}
                          aria-label="Delete application"
                          className="text-muted-foreground cursor-pointer rounded p-1 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <EditApplicationModal
        isOpen={editingApplication !== null}
        onClose={() => setEditingApplication(null)}
        applicationData={editingApplication}
      />

      <DeleteApplicationModal
        isOpen={deletingApplication !== null}
        onClose={() => setDeletingApplication(null)}
        applicationId={deletingApplication?.id || ""}
      />
    </>
  );
}
