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
}: {
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const handleSuccess = useCallback(() => setIsOpen(false), []);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className={className}>
          <Upload className="h-4 w-4" />
          Import
        </Button>
      </DialogTrigger>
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
