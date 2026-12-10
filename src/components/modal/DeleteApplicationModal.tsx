"use client";
import { deleteApplication } from "@/app/actions/application";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

interface DeleteApplicationModalProps {
  applicationId: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function DeleteApplicationModal({
  applicationId,
  isOpen,
  onClose,
}: DeleteApplicationModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    if (!applicationId) return;
    setIsDeleting(true);
    try {
      const result = await deleteApplication(applicationId);
      if (result.success) {
        toast.success("Application deleted successfully.");
        onClose();
        router.refresh();
      } else {
        toast.error(result.error || "Failed to delete application.");
      }
    } catch (error) {
      toast.error("Failed to delete application.");
      console.error("Failed to delete application:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Confirm Deletion</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete this application? This action cannot
            be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
