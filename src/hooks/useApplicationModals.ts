"use client";

import type { Application as PrismaApplication } from "@prisma/client";
import { useMemo, useState } from "react";

export function useApplicationModals(applications: PrismaApplication[]) {
  const [viewingApplication, setViewingApplication] =
    useState<PrismaApplication | null>(null);
  const [editingApplication, setEditingApplication] =
    useState<PrismaApplication | null>(null);
  const [deletingApplication, setDeletingApplication] =
    useState<PrismaApplication | null>(null);

  const activeDetailApplication = useMemo(() => {
    if (!viewingApplication) return null;
    return (
      applications.find((a) => a.id === viewingApplication.id) ??
      viewingApplication
    );
  }, [applications, viewingApplication]);

  return {
    activeDetailApplication,
    editingApplication,
    deletingApplication,
    openDetail: setViewingApplication,
    closeDetail: () => setViewingApplication(null),
    openEdit: setEditingApplication,
    closeEdit: () => setEditingApplication(null),
    openDelete: setDeletingApplication,
    closeDelete: () => setDeletingApplication(null),
  };
}
