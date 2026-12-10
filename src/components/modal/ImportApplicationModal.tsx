"use client";
import { Upload } from "lucide-react";
import { useCallback, useState } from "react";
import { CSVImportForm } from "../ImportCSVForm";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

export default function ImportApplicationModal() {
  const [isOpen, setIsOpen] = useState(false);
  const handleSuccess = useCallback(() => setIsOpen(false), []);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="default">
          <Upload className="h-4 w-4" />
          Import
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import from CSV</DialogTitle>
        </DialogHeader>
        <CSVImportForm onSuccess={handleSuccess} />
      </DialogContent>
    </Dialog>
  );
}
