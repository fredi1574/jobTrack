"use client";

import { toggleApplicationPin } from "@/app/actions/application";
import { useApplicationModals } from "@/hooks/useApplicationModals";
import { useApplicationSelection } from "@/hooks/useApplicationSelection";
import type { ApplicationSortKey } from "@/hooks/useDashboardFilters";
import { type CurrencyCode } from "@/lib/currency";
import type { Application as PrismaApplication } from "@prisma/client";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ApplicationBulkActionBar from "./applications/ApplicationBulkActionBar";
import ApplicationListRow from "./applications/ApplicationListRow";
import ApplicationModals from "./applications/ApplicationModals";
import ApplicationPaginationFooter from "./applications/ApplicationPaginationFooter";
import NoJobApplications from "./NoJobApplications";

interface ApplicationListProps {
  applications: PrismaApplication[];
  currency: CurrencyCode;
  totalCount: number;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  sortColumn: ApplicationSortKey | null;
  sortDirection: "asc" | "desc";
  handleSort: (column: ApplicationSortKey) => void;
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
  const modals = useApplicationModals(applications);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);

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

  useEffect(() => {
    setPage(1);
  }, [applications.length, sortColumn, sortDirection]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginatedApps = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedAndPrioritizedApplications.slice(start, start + pageSize);
  }, [sortedAndPrioritizedApplications, safePage, pageSize]);

  const selection = useApplicationSelection(applications, paginatedApps);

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

  const renderSortButton = (column: ApplicationSortKey, label: string) => {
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
        <div className="bg-muted/40 border-border/60 text-muted-foreground hidden grid-cols-[36px_minmax(0,2.2fr)_minmax(0,1.2fr)_80px_140px_110px_156px] items-center gap-3 border-b px-4 py-2.5 text-xs md:grid">
          <div className="flex items-center justify-center">
            <input
              type="checkbox"
              aria-label="Select all applications on page"
              checked={selection.allOnPageSelected}
              onChange={selection.toggleSelectAllOnPage}
              className="accent-primary size-3.5 cursor-pointer rounded"
            />
          </div>
          <div>{renderSortButton("company", "Company & Role")}</div>
          <div>{renderSortButton("location", "Location")}</div>
          <div className="flex justify-center">
            {renderSortButton("fitScore", "Fit")}
          </div>
          <div>{renderSortButton("status", "Status")}</div>
          <div>{renderSortButton("appliedAt", "Applied")}</div>
          <div className="text-right">Actions</div>
        </div>

        <div className="divide-border/50 divide-y">
          {paginatedApps.map((app) => (
            <ApplicationListRow
              key={app.id}
              app={app}
              currency={currency}
              isSelected={selection.selectedIds.has(app.id)}
              onSelect={selection.toggleRowSelection}
              onView={modals.openDetail}
              onEdit={modals.openEdit}
              onDelete={modals.openDelete}
              onPinToggle={handlePinToggle}
            />
          ))}
        </div>

        <ApplicationPaginationFooter
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          totalItems={sortedAndPrioritizedApplications.length}
          pageSize={pageSize}
          safePage={safePage}
          totalPages={totalPages}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          onPageChange={setPage}
        />
      </div>

      <ApplicationBulkActionBar
        selectedCount={selection.selectedIds.size}
        isBulkPending={selection.isBulkPending}
        deleteConfirmOpen={selection.bulkDeleteConfirmOpen}
        onDeleteConfirmOpenChange={selection.setBulkDeleteConfirmOpen}
        onBulkMove={selection.handleBulkMove}
        onConfirmBulkDelete={selection.handleConfirmBulkDelete}
        onClearSelection={selection.clearSelection}
      />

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
    </>
  );
}
