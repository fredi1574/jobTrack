import type { CurrencyCode } from "@/lib/currency";
import { Application as PrismaApplication } from "@prisma/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import EditApplicationForm from "./EditApplicationForm";

interface EditApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  applicationData: PrismaApplication | null;
  currency?: CurrencyCode;
}

export default function EditApplicationModal({
  isOpen,
  onClose,
  applicationData,
  currency = "ILS",
}: EditApplicationModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] w-full max-w-[calc(100%-1.25rem)] flex-col overflow-hidden rounded-xl p-0 sm:max-w-2xl md:max-w-3xl lg:max-w-4xl">
        <DialogHeader className="border-b px-4 py-3.5 text-left sm:px-6 sm:py-4">
          <DialogTitle>Edit Application</DialogTitle>
          <DialogDescription>
            Update the details for this job application.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 pb-5 sm:px-6 sm:pb-6">
          {applicationData && (
            <EditApplicationForm
              key={applicationData.id}
              applicationData={applicationData}
              onClose={onClose}
              currency={currency}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
