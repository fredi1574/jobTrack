"use client";
import type { CurrencyCode } from "@/lib/currency";
import { PlusCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "../ui/button";
import AddApplicationModal from "./AddApplicationModal";

export default function AddApplication({
  className,
  currency = "ILS",
}: {
  className?: string;
  currency?: CurrencyCode;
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
      <AddApplicationModal
        isOpen={isOpen}
        onClose={handleClose}
        currency={currency}
      />
    </>
  );
}
