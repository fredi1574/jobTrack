"use client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DeleteContactModalProps {
  onDeleteContact: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending?: boolean;
}

export default function DeleteContactModal({
  onDeleteContact,
  open,
  onOpenChange,
  isPending = false,
}: DeleteContactModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Are you sure you want to delete this contact?
          </DialogTitle>
          <DialogDescription>
            This action cannot be undone and permanently removes this contact.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-4">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onDeleteContact}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
