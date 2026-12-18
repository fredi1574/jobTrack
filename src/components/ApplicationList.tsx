"use client";

import {
  bulkDeleteApplications,
  bulkUpdateApplicationStatus,
  toggleApplicationPin,
} from "@/app/actions/application";
import StatusDropdown from "@/components/applicationItem/StatusDropdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { POSSIBLE_APPLICATION_STATUSES, STATUS_ICONS } from "@/lib/constants";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
import { isApplicationStale } from "@/lib/stale-applications";
import { cn } from "@/lib/utils";
import type { ApplicationStatus } from "@/types/application";
import type { Application as PrismaApplication } from "@prisma/client";
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Pencil,
  Pin,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import ApplicationDetailSheet from "./ApplicationDetailSheet";
import CompanyAvatar from "./CompanyAvatar";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import EditApplicationModal from "./modal/EditApplicationModal";
import NoJobApplications from "./NoJobApplications";

interface ApplicationListProps {
  applications: PrismaApplication[];
  currency: CurrencyCode;
  totalCount: number;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  sortColumn: keyof PrismaApplication | null;
  sortDirection: "asc" | "desc";
  handleSort: (column: keyof PrismaApplication) => void;
}

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

function formatUtcDate(dateInput: Date | string | null): string {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function ApplicationList({
  applications,
  currency,
  hasActiveFilters,
  onClearFilters,
  sortColumn,
  sortDirection,
  handleSort,
}: ApplicationListProps) {
  const router = useRouter();
  const [viewingApplication, setViewingApplication] =
    useState<PrismaApplication | null>(null);
  const [editingApplication, setEditingApplication] =
    useState<PrismaApplication | null>(null);
  const [deletingApplication, setDeletingApplication] =
    useState<PrismaApplication | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [isBulkPending, startBulkTransition] = useTransition();

  const sortedAndPrioritizedApplications = useMemo(() => {
    const sorted = [...applications];
    sorted.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return 0;
    });
    return sorted;
  }, [applications]);

  const totalPages = Math.max(
    1,
    Math.ceil(sortedAndPrioritizedApplications.length / pageSize),
  );
  const safePage = Math.min(page, totalPages);

  // Reset pagination to page 1 when filter/sort changes and keep within bounds
  useEffect(() => {
    setPage(1);
  }, [applications.length, sortColumn, sortDirection]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    const validIds = new Set(applications.map((a) => a.id));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [applications]);

  // Keep open detail sheet in sync after mutations
  const activeDetailApplication = useMemo(() => {
    if (!viewingApplication) return null;
    return (
      applications.find((a) => a.id === viewingApplication.id) ??
      viewingApplication
    );
  }, [applications, viewingApplication]);

  const paginatedApps = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedAndPrioritizedApplications.slice(start, start + pageSize);
  }, [sortedAndPrioritizedApplications, safePage, pageSize]);

  const allOnPageSelected =
    paginatedApps.length > 0 &&
    paginatedApps.every((app) => selectedIds.has(app.id));

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        for (const app of paginatedApps) next.delete(app.id);
      } else {
        for (const app of paginatedApps) next.add(app.id);
      }
      return next;
    });
  };

  const toggleRowSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkMove = (status: ApplicationStatus) => {
    const ids = Array.from(selectedIds);
    startBulkTransition(async () => {
      const res = await bulkUpdateApplicationStatus(ids, status);
      if (res.success) {
        toast.success(
          `Moved ${res.updatedCount ?? ids.length} application(s) to ${status}.`,
        );
        setSelectedIds(new Set());
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update selected applications.");
      }
    });
  };

  const handleConfirmBulkDelete = () => {
    const ids = Array.from(selectedIds);
    startBulkTransition(async () => {
      const res = await bulkDeleteApplications(ids);
      setBulkDeleteConfirmOpen(false);
      if (res.success) {
        toast.success(
          `Deleted ${res.deletedCount ?? ids.length} application(s).`,
        );
        setSelectedIds(new Set());
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete selected applications.");
      }
    });
  };

  const handlePinToggle = async (
    e: React.MouseEvent,
    app: PrismaApplication,
  ) => {
    e.stopPropagation();
    const res = await toggleApplicationPin(app.id);
    if (res.success) {
      toast.success(res.pinned ? "Application pinned" : "Application unpinned");
      router.refresh();
    } else {
      toast.error(res.error || "Failed to update pin.");
    }
  };

  const renderSortButton = (
    column: keyof PrismaApplication,
    label: string,
  ) => {
    const isActive = sortColumn === column;
    return (
      <button
        type="button"
        onClick={() => handleSort(column)}
        className="hover:text-foreground inline-flex cursor-pointer items-center gap-1 font-medium transition-colors"
      >
        <span>{label}</span>
        {isActive ? (
          sortDirection === "asc" ? (
            <ArrowUp className="size-3" />
          ) : (
            <ArrowDown className="size-3" />
          )
        ) : (
          <ArrowUpDown className="size-3 opacity-40" />
        )}
      </button>
    );
  };

  if (sortedAndPrioritizedApplications.length === 0) {
    return (
      <NoJobApplications
        hasActiveFilters={hasActiveFilters}
        onClearFilters={onClearFilters}
      />
    );
  }

  const rangeStart = (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(
    safePage * pageSize,
    sortedAndPrioritizedApplications.length,
  );

  return (
    <>
      <div className="border-border/70 bg-card surface-elevated overflow-hidden rounded-xl border">
        {/* Desktop Table Header */}
        <div className="bg-muted/40 border-border/60 text-muted-foreground hidden grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.2fr)_130px_110px_124px] items-center gap-3 border-b px-4 py-2.5 text-xs md:grid">
          <div className="flex items-center justify-center">
            <input
              type="checkbox"
              aria-label="Select all applications on page"
              checked={allOnPageSelected}
              onChange={toggleSelectAllOnPage}
              className="accent-primary size-3.5 cursor-pointer rounded"
            />
          </div>
          <div>{renderSortButton("company", "Company & Role")}</div>
          <div>{renderSortButton("location", "Location")}</div>
          <div>{renderSortButton("status", "Status")}</div>
          <div>{renderSortButton("appliedAt", "Applied")}</div>
          <div className="text-right">Actions</div>
        </div>

        {/* Rows */}
        <div className="divide-border/50 divide-y">
          {paginatedApps.map((app) => {
            const matchMeta = parseAgentMatchMeta(app.notes);
            const isSelected = selectedIds.has(app.id);
            const isStale = isApplicationStale(app);

            return (
              <div
                key={app.id}
                role="button"
                tabIndex={0}
                onClick={() => setViewingApplication(app)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setViewingApplication(app);
                  }
                }}
                className={cn(
                  "hover:bg-muted/35 focus-visible:ring-ring group cursor-pointer px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                  isSelected && "bg-primary/5",
                )}
              >
                {/* Desktop Row */}
                <div className="hidden grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.2fr)_130px_110px_124px] items-center gap-3 md:grid">
                  <div
                    className="flex items-center justify-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Select ${app.company}`}
                      checked={isSelected}
                      onChange={() => toggleRowSelection(app.id)}
                      className="accent-primary size-3.5 cursor-pointer rounded"
                    />
                  </div>

                  {/* Company + Role + Monogram + Fit Score */}
                  <div className="flex min-w-0 items-center gap-3">
                    <CompanyAvatar company={app.company} url={app.url} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">
                          {app.company}
                        </span>
                        {matchMeta && (
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                              getMatchScoreBadgeClass(matchMeta.score),
                            )}
                          >
                            <Sparkles className="size-2.5" />
                            {matchMeta.score}%
                          </span>
                        )}
                        {isStale && (
                          <span
                            title="No status change in over 7 days"
                            className="size-1.5 shrink-0 rounded-full bg-amber-500"
                          />
                        )}
                      </div>
                      <div className="text-muted-foreground flex items-center gap-2 text-xs">
                        <span className="truncate">{app.position}</span>
                        {app.salary != null && app.salary > 0 && (
                          <span className="text-foreground/75 shrink-0 font-medium tabular-nums">
                            · {formatSalary(app.salary, currency)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="text-muted-foreground truncate text-xs">
                    {app.location || "—"}
                  </div>

                  {/* Status */}
                  <div onClick={(e) => e.stopPropagation()}>
                    <StatusDropdown application={app} />
                  </div>

                  {/* Applied Date */}
                  <div className="text-muted-foreground text-xs tabular-nums">
                    {formatUtcDate(app.appliedAt)}
                  </div>

                  {/* Quick Actions */}
                  <div
                    className="flex items-center justify-end gap-0.5 opacity-65 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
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
                        title="Open job posting"
                        aria-label="Open job link"
                        className="text-muted-foreground hover:text-primary hover:bg-accent flex size-7 items-center justify-center rounded-md transition-colors"
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handlePinToggle(e, app)}
                      aria-label={app.pinned ? "Unpin" : "Pin"}
                      className="text-muted-foreground hover:text-primary hover:bg-accent flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
                    >
                      <Pin
                        className={cn(
                          "size-3.5 transition-transform",
                          app.pinned && "text-primary fill-primary rotate-45",
                        )}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingApplication(app)}
                      aria-label="Edit application"
                      className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingApplication(app)}
                      aria-label="Delete application"
                      className="text-muted-foreground flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Mobile Card Row */}
                <div className="space-y-2 md:hidden">
                  <div className="flex items-start gap-2.5">
                    <div
                      className="pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Select ${app.company}`}
                        checked={isSelected}
                        onChange={() => toggleRowSelection(app.id)}
                        className="accent-primary size-4 cursor-pointer rounded"
                      />
                    </div>
                    <CompanyAvatar company={app.company} url={app.url} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">
                          {app.company}
                        </span>
                        {matchMeta && (
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                              getMatchScoreBadgeClass(matchMeta.score),
                            )}
                          >
                            {matchMeta.score}%
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground truncate text-xs">
                        {app.position}
                      </p>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <StatusDropdown application={app} />
                    </div>
                  </div>
                  <div className="text-muted-foreground flex items-center justify-between pl-7 text-[11px]">
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="size-3 shrink-0" />
                        <span className="truncate">{app.location}</span>
                      </span>
                      <span className="tabular-nums">
                        {formatUtcDate(app.appliedAt)}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {app.resumeUrl && (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary inline-flex items-center gap-0.5 font-medium"
                        >
                          <FileText className="size-3" /> CV
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination Footer */}
        <div className="border-border/70 bg-muted/20 flex flex-col items-center justify-between gap-2.5 border-t px-4 py-2.5 text-xs sm:flex-row">
          <div className="text-muted-foreground flex items-center gap-2 tabular-nums">
            <span>
              Showing <strong className="text-foreground">{rangeStart}</strong>–
              <strong className="text-foreground">{rangeEnd}</strong> of{" "}
              <strong className="text-foreground">
                {sortedAndPrioritizedApplications.length}
              </strong>
            </span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="border-border bg-background rounded-md border px-2 py-0.5 text-xs"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2 text-xs"
              >
                <ChevronLeft className="mr-0.5 size-3.5" />
                Prev
              </Button>
              <span className="text-muted-foreground px-1.5 tabular-nums">
                Page {safePage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 px-2 text-xs"
              >
                Next
                <ChevronRight className="ml-0.5 size-3.5" />
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="fixed inset-x-4 bottom-20 z-30 mx-auto flex max-w-lg items-center justify-between gap-2 rounded-xl border border-border bg-card/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md md:bottom-6">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
              {selectedIds.size}
            </span>
            <span>selected</span>
          </div>

          <div className="flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBulkPending}
                  className="h-8 text-xs"
                >
                  {isBulkPending ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <ArrowRightLeft className="mr-1.5 size-3.5" />
                  )}
                  Move to
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 p-1">
                {POSSIBLE_APPLICATION_STATUSES.map((statusOption) => (
                  <DropdownMenuItem
                    key={statusOption}
                    onSelect={() => handleBulkMove(statusOption)}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium"
                  >
                    {STATUS_ICONS[statusOption.toLowerCase()]}
                    <span>{statusOption}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBulkPending}
              onClick={() => setBulkDeleteConfirmOpen(true)}
              className="h-8 text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
            >
              <Trash2 className="mr-1 size-3.5" />
              Delete
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBulkPending}
              onClick={() => setSelectedIds(new Set())}
              aria-label="Clear selection"
              className="size-8 p-0"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Slide-Over Detail Sheet */}
      <ApplicationDetailSheet
        application={activeDetailApplication}
        currency={currency}
        onClose={() => setViewingApplication(null)}
        onEdit={(app) => setEditingApplication(app)}
        onDelete={(app) => setDeletingApplication(app)}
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

      <Dialog
        open={bulkDeleteConfirmOpen}
        onOpenChange={setBulkDeleteConfirmOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {selectedIds.size} selected application
              {selectedIds.size === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone and will permanently delete the
              selected applications and any attached resumes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isBulkPending}
              onClick={() => setBulkDeleteConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isBulkPending}
              onClick={handleConfirmBulkDelete}
            >
              {isBulkPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
