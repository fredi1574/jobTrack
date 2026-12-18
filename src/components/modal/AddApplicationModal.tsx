"use client";
import type { CurrencyCode } from "@/lib/currency";
import { Application } from "@prisma/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import AddApplicationForm from "./AddApplicationForm";

interface AddApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: Partial<Application> | null;
  currency?: CurrencyCode;
}

export default function AddApplicationModal({
  isOpen,
  onClose,
  initialData,
  currency = "ILS",
}: AddApplicationModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] w-full max-w-[calc(100%-1.25rem)] flex-col overflow-hidden rounded-xl p-0 sm:max-w-2xl md:max-w-3xl lg:max-w-4xl">
        <DialogHeader className="border-b px-4 py-3.5 text-left sm:px-6 sm:py-4">
          <DialogTitle>Add New Application</DialogTitle>
          <DialogDescription>
            Fill in the details for the job application you are tracking.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 pb-5 sm:px-6 sm:pb-6">
          {isOpen && (
            <AddApplicationForm
              onSuccess={onClose}
              initialData={initialData}
              currency={currency}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
