"use client";
import { resetLastStatusChangeDate } from "@/app/actions/application";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ClockAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

interface NoResponseWarningTooltipProps {
  daysSinceLastStatusChange: number;
  applicationId: string;
}

export default function NoResponseWarningTooltip({
  daysSinceLastStatusChange,
  applicationId,
}: NoResponseWarningTooltipProps) {
  const router = useRouter();
  const [isResetting, setIsResetting] = useState(false);

  const handleWaitMore = async (event: React.MouseEvent) => {
    event.stopPropagation();
    setIsResetting(true);
    try {
      const result = await resetLastStatusChangeDate(applicationId);
      if (result.success) {
        toast.success("Follow-up timer reset.");
        router.refresh();
      } else {
        toast.error(result.error || "Failed to reset timer.");
      }
    } catch {
      toast.error("Failed to reset timer.");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className="mr-2 flex items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <ClockAlert className="size-4 text-red-500" />
          </span>
        </TooltipTrigger>
        <TooltipContent color="red" className="flex flex-col gap-1">
          <p>{daysSinceLastStatusChange} days since last status change</p>
          <Button
            onClick={handleWaitMore}
            disabled={isResetting}
            variant="default"
            size="xs"
            className="p-1.5"
          >
            {isResetting ? "Resetting..." : "Wait More"}
          </Button>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
