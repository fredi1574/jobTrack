"use client";

import {
  bulkDeleteApplications,
  bulkUpdateApplicationStatus,
} from "@/app/actions/application";
import type { ApplicationStatus } from "@/types/application";
import type { Application as PrismaApplication } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

export function useApplicationSelection(
  applications: PrismaApplication[],
  paginatedApps: PrismaApplication[],
) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [isBulkPending, startBulkTransition] = useTransition();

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

  const clearSelection = () => setSelectedIds(new Set());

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

  return {
    selectedIds,
    allOnPageSelected,
    bulkDeleteConfirmOpen,
    setBulkDeleteConfirmOpen,
    isBulkPending,
    toggleSelectAllOnPage,
    toggleRowSelection,
    clearSelection,
    handleBulkMove,
    handleConfirmBulkDelete,
  };
}
