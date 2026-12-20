"use client";

import type { CurrencyCode } from "@/lib/currency";
import type { Application as PrismaApplication } from "@prisma/client";
import ApplicationDetailSheet from "../ApplicationDetailSheet";
import DeleteApplicationModal from "../modal/DeleteApplicationModal";
import EditApplicationModal from "../modal/EditApplicationModal";

interface ApplicationModalsProps {
  currency: CurrencyCode;
  activeDetailApplication: PrismaApplication | null;
  editingApplication: PrismaApplication | null;
  deletingApplication: PrismaApplication | null;
  onCloseDetail: () => void;
  onOpenEdit: (app: PrismaApplication) => void;
  onCloseEdit: () => void;
  onOpenDelete: (app: PrismaApplication) => void;
  onCloseDelete: () => void;
}

export default function ApplicationModals({
  currency,
  activeDetailApplication,
  editingApplication,
  deletingApplication,
  onCloseDetail,
  onOpenEdit,
  onCloseEdit,
  onOpenDelete,
  onCloseDelete,
}: ApplicationModalsProps) {
  return (
    <>
      <ApplicationDetailSheet
        application={activeDetailApplication}
        currency={currency}
        onClose={onCloseDetail}
        onEdit={onOpenEdit}
        onDelete={onOpenDelete}
      />

      <EditApplicationModal
        isOpen={editingApplication !== null}
        onClose={onCloseEdit}
        applicationData={editingApplication}
        currency={currency}
      />

      <DeleteApplicationModal
        isOpen={deletingApplication !== null}
        onClose={onCloseDelete}
        applicationId={deletingApplication?.id || ""}
      />
    </>
  );
}
