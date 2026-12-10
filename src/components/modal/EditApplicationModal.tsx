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
}

export default function EditApplicationModal({
  isOpen,
  onClose,
  applicationData,
}: EditApplicationModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl p-0 md:max-w-3xl lg:max-w-4xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Edit Application</DialogTitle>
          <DialogDescription>
            Update the details for this job application.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {applicationData && (
            <EditApplicationForm
              key={applicationData.id}
              applicationData={applicationData}
              onClose={onClose}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
