"use client";
import { Application as PrismaApplication } from "@prisma/client";
import { Accordion } from "@radix-ui/react-accordion";
import { useMemo, useState } from "react";
import ApplicationAccordionItem from "./applicationItem/ApplicationAccordionItem";
import DeleteApplicationModal from "./modal/DeleteApplicationModal";
import EditApplicationModal from "./modal/EditApplicationModal";
import NoJobApplications from "./NoJobApplications";
import ApplicationsHeader from "./TableHeader";

interface ApplicationListProps {
  applications: PrismaApplication[];
  totalCount: number;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  sortColumn: keyof PrismaApplication | null;
  sortDirection: "asc" | "desc";
  handleSort: (column: keyof PrismaApplication) => void;
}

export default function ApplicationList({
  applications,
  hasActiveFilters,
  onClearFilters,
  sortColumn,
  sortDirection,
  handleSort,
}: ApplicationListProps) {
  const [editingApplication, setEditingApplication] =
    useState<PrismaApplication | null>(null);
  const [deletingApplication, setDeletingApplication] =
    useState<PrismaApplication | null>(null);

  const sortedAndPrioritizedApplications = useMemo(() => {
    const sorted = [...applications];
    sorted.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return 0;
    });
    return sorted;
  }, [applications]);

  return (
    <>
      {sortedAndPrioritizedApplications.length > 0 ? (
        <div className="overflow-hidden rounded-xl shadow-xs sm:mx-auto sm:w-full">
          <ApplicationsHeader
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSort={handleSort}
          />

          <Accordion
            type="single"
            collapsible
            className="border-border bg-card divide-border/70 w-full divide-y rounded-xl border sm:rounded-t-none"
          >
            {sortedAndPrioritizedApplications.map((application) => (
              <ApplicationAccordionItem
                key={application.id}
                application={application}
                onEdit={setEditingApplication}
                onDelete={setDeletingApplication}
              />
            ))}
          </Accordion>
        </div>
      ) : (
        <NoJobApplications
          hasActiveFilters={hasActiveFilters}
          onClearFilters={onClearFilters}
        />
      )}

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
