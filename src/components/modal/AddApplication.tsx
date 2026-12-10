"use client";
import { PlusCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "../ui/button";
import AddApplicationModal from "./AddApplicationModal";

export default function AddApplication() {
  const [isOpen, setIsOpen] = useState(false);
  const handleClose = useCallback(() => setIsOpen(false), []);

  return (
    <>
      <Button onClick={() => setIsOpen(true)} variant="default">
        <PlusCircle className="h-4 w-4" />
        Add Application
      </Button>
      <AddApplicationModal isOpen={isOpen} onClose={handleClose} />
    </>
  );
}
