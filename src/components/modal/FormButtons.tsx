"use client";

import { Loader } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "../ui/button";
import { DialogClose } from "../ui/dialog";

interface SubmitButtonProps {
  text: string;
  pendingText: string;
  icon: React.ReactNode;
  isPending?: boolean;
}

export function SubmitButton({
  text,
  pendingText,
  icon,
  isPending,
}: SubmitButtonProps) {
  const { pending: formPending } = useFormStatus();
  const pending = isPending ?? formPending;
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
