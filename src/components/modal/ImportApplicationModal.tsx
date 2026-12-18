"use client";
import { Upload } from "lucide-react";
import { useCallback, useState } from "react";
import { CSVImportForm } from "../ImportCSVForm";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

export default function ImportApplicationModal({
  className,
  open,
  onOpenChange,
  hideTrigger = false,
}: {
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );
  const handleSuccess = useCallback(() => setOpen(false), [setOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline" className={className}>
            <Upload className="h-4 w-4" />
            Import
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV spreadsheet to bulk-import your job applications.
          </DialogDescription>
        </DialogHeader>
        <CSVImportForm onSuccess={handleSuccess} />
      </DialogContent>
    </Dialog>
  );
}
