"use client";

import { Loader } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "../ui/button";
import { DialogClose } from "../ui/dialog";

interface SubmitButtonProps {
  text: string;
  pendingText: string;
  icon: React.ReactNode;
}

export function SubmitButton({ text, pendingText, icon }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button
      size="default"
      variant="default"
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className="w-full sm:w-auto"
    >
      {pending ? (
        <>
          <Loader className="h-4 w-4 animate-spin" />
          {pendingText}
        </>
      ) : (
        <>
          {icon}
          {text}
        </>
      )}
    </Button>
  );
}

export function CancelButton() {
  return (
    <DialogClose asChild>
      <Button
        size="default"
        variant="outline"
        type="button"
        className="w-full sm:w-auto"
      >
        Cancel
      </Button>
    </DialogClose>
  );
}
