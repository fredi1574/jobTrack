"use client";
import { PlusCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "../ui/button";
import AddApplicationModal from "./AddApplicationModal";

export default function AddApplication({
  className,
}: {
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const handleClose = useCallback(() => setIsOpen(false), []);

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant="default"
        className={className}
      >
        <PlusCircle className="h-4 w-4" />
        Add Application
      </Button>
      <AddApplicationModal isOpen={isOpen} onClose={handleClose} />
    </>
  );
}
