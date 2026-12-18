"use client";
import {
  toggleApplicationPin,
  updateApplicationStatus,
} from "@/app/actions/application";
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
import {
  POSSIBLE_APPLICATION_STATUSES,
  STATUS_COLORS,
  STATUS_ICONS,
} from "@/lib/constants";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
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
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import ApplicationDetailSheet from "./ApplicationDetailSheet";
import CompanyAvatar from "./CompanyAvatar";
import AddApplicationModal from "./modal/AddApplicationModal";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import EditApplicationModal from "./modal/EditApplicationModal";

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

function formatUtcShortDate(dateInput: Date | string | null): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}`;
}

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
  const [optimisticStatuses, setOptimisticStatuses] = useState<
    Record<string, ApplicationStatus>
  >({});
  const moveSeqRef = useRef<Map<string, number>>(new Map());
  const inFlightSeqRef = useRef<Map<string, number>>(new Map());
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [viewingApplication, setViewingApplication] =
    useState<PrismaApplication | null>(null);
  const [editingApplication, setEditingApplication] =
    useState<PrismaApplication | null>(null);
  const [deletingApplication, setDeletingApplication] =
    useState<PrismaApplication | null>(null);

  // Clear settled optimistic overrides only once fresh server props confirm the
  // settled status (or the application was removed) and no newer move is in flight.
  useEffect(() => {
    setOptimisticStatuses((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      const appById = new Map(applications.map((a) => [a.id, a]));
      let changed = false;
      const next: Record<string, ApplicationStatus> = {};
      for (const id of keys) {
        const isInFlight = inFlightSeqRef.current.has(id);
        const serverApp = appById.get(id);
        if (isInFlight || (serverApp && serverApp.status !== prev[id])) {
          next[id] = prev[id];
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [applications]);

  const moveApplicationToStatus = async (
    app: PrismaApplication,
    targetStatus: ApplicationStatus,
  ) => {
    const currentStatus = optimisticStatuses[app.id] ?? app.status;
    if (currentStatus === targetStatus) return;

    const seq = (moveSeqRef.current.get(app.id) ?? 0) + 1;
    moveSeqRef.current.set(app.id, seq);
    inFlightSeqRef.current.set(app.id, seq);
    setOptimisticStatuses((prev) => ({ ...prev, [app.id]: targetStatus }));

    try {
      const result = await updateApplicationStatus(app.id, targetStatus);
      const isLatest = moveSeqRef.current.get(app.id) === seq;
      if (inFlightSeqRef.current.get(app.id) === seq) {
        inFlightSeqRef.current.delete(app.id);
      }
      if (!isLatest) return;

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
      const isLatest = moveSeqRef.current.get(app.id) === seq;
      if (inFlightSeqRef.current.get(app.id) === seq) {
        inFlightSeqRef.current.delete(app.id);
      }
      if (!isLatest) return;

      setOptimisticStatuses((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });
      toast.error("Failed to move application.");
    }
  };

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
              {/* Sticky Column Header */}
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

              {/* Cards */}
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
                  columnApps.map((app) => {
                    const currentStatus =
                      optimisticStatuses[app.id] ??
                      (app.status as ApplicationStatus);
                    const matchMeta = parseAgentMatchMeta(app.notes);
                    const isStale = isApplicationStale(app);
                    return (
                      <div
                        key={app.id}
                        role="button"
                        tabIndex={0}
                        draggable
                        onClick={() => setViewingApplication(app)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setViewingApplication(app);
                          }
                        }}
                        onDragStart={() => setDraggedId(app.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStatus(null);
                        }}
                        className={cn(
                          "bg-card border-border/80 surface-elevated focus-visible:ring-ring group cursor-pointer rounded-lg border p-3 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:outline-none md:cursor-grab md:active:cursor-grabbing",
                          draggedId === app.id &&
                            "scale-[0.98] rotate-[1deg] opacity-50 shadow-lg",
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
                                <p
                                  className="truncate text-sm font-semibold"
                                  title={app.company}
                                >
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
                              handlePin(app);
                            }}
                            aria-label={app.pinned ? "Unpin" : "Pin"}
                            className="text-muted-foreground hover:text-primary -mt-1 -mr-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md"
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
                          className="border-border/60 mt-2.5 flex items-center justify-between gap-1 border-t pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Touch-friendly quick move status dropdown */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Move ${app.company} to another status`}
                                className="text-muted-foreground hover:bg-accent hover:text-foreground inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors"
                              >
                                <ArrowRightLeft className="size-3" />
                                <span>Move</span>
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-40 p-1">
                              {POSSIBLE_APPLICATION_STATUSES.map(
                                (statusOption) => (
                                  <DropdownMenuItem
                                    key={statusOption}
                                    disabled={currentStatus === statusOption}
                                    onSelect={() =>
                                      moveApplicationToStatus(app, statusOption)
                                    }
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
                                ),
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <div className="flex items-center gap-0.5">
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
                                aria-label="Open job link"
                                className="text-muted-foreground hover:text-primary hover:bg-accent flex size-8 items-center justify-center rounded-md transition-colors"
                              >
                                <ExternalLink className="size-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingApplication(app)}
                              aria-label="Edit application"
                              className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-8 cursor-pointer items-center justify-center rounded-md transition-colors"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingApplication(app)}
                              aria-label="Delete application"
                              className="text-muted-foreground flex size-8 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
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

      <ApplicationDetailSheet
        application={
          viewingApplication
            ? (applications.find((a) => a.id === viewingApplication.id) ??
              viewingApplication)
            : null
        }
        currency={currency}
        onClose={() => setViewingApplication(null)}
        onEdit={(app) => setEditingApplication(app)}
        onDelete={(app) => setDeletingApplication(app)}
      />

      <AddApplicationModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        currency={currency}
      />

      <EditApplicationModal
        isOpen={editingApplication !== null}
        onClose={() => setEditingApplication(null)}
        applicationData={editingApplication}
        currency={currency}
      />

      <DeleteApplicationModal
        isOpen={deletingApplication !== null}
        onClose={() => setDeletingApplication(null)}
        applicationId={deletingApplication?.id || ""}
      />
    </>
  );
}
