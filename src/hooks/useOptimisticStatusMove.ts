"use client";

import { updateApplicationStatus } from "@/app/actions/application";
import type { ApplicationStatus } from "@/types/application";
import type { Application as PrismaApplication } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export function useOptimisticStatusMove(applications: PrismaApplication[]) {
  const router = useRouter();
  const [optimisticStatuses, setOptimisticStatuses] = useState<
    Record<string, ApplicationStatus>
  >({});
  const moveSeqRef = useRef<Map<string, number>>(new Map());
  const inFlightSeqRef = useRef<Map<string, number>>(new Map());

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

  const rollback = (id: string) => {
    setOptimisticStatuses((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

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
        rollback(app.id);
        toast.error(result.error || "Failed to move application.");
      }
    } catch {
      const isLatest = moveSeqRef.current.get(app.id) === seq;
      if (inFlightSeqRef.current.get(app.id) === seq) {
        inFlightSeqRef.current.delete(app.id);
      }
      if (!isLatest) return;

      rollback(app.id);
      toast.error("Failed to move application.");
    }
  };

  return {
    optimisticStatuses,
    moveApplicationToStatus,
  };
}
