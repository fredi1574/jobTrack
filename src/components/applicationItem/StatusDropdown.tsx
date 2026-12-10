"use client";
import { updateApplicationStatus } from "@/app/actions/application";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  POSSIBLE_APPLICATION_STATUSES,
  STATUS_COLORS,
  STATUS_ICONS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ApplicationStatus } from "@/types/application";
import { Application as PrismaApplication } from "@prisma/client";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

interface StatusDropdownProps {
  application: PrismaApplication;
}

export default function StatusDropdown({
  application,
}: StatusDropdownProps): React.ReactElement {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleStatusChange = (newStatus: ApplicationStatus) => {
    startTransition(async () => {
      try {
        const result = await updateApplicationStatus(application.id, newStatus);
        if (result?.success) {
          toast.success(`Status updated to ${newStatus}`);
          router.refresh();
        } else {
          toast.error(result?.error || "Failed to update status.");
        }
      } catch (error) {
        console.error("Error updating status:", error);
        toast.error("Failed to update status.");
      }
    });
  };

  const statusKey = application.status.toLowerCase();
  const pillColor =
    STATUS_COLORS[statusKey] ??
    "bg-muted text-muted-foreground ring-1 ring-inset ring-border";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isPending}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            pillColor,
            isPending && "cursor-wait opacity-70",
          )}
        >
          {isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            STATUS_ICONS[statusKey]
          )}
          <span className="truncate">{application.status}</span>
          <ChevronDown className="size-3 opacity-70" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-40 p-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-0.5">
          {POSSIBLE_APPLICATION_STATUSES.map((statusOption) => (
            <DropdownMenuItem
              key={statusOption}
              disabled={isPending || application.status === statusOption}
              onSelect={() => handleStatusChange(statusOption)}
              className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium"
            >
              <div className="flex items-center gap-2">
                {STATUS_ICONS[statusOption.toLowerCase()]}
                <span>{statusOption}</span>
              </div>
              {application.status === statusOption && (
                <Check className="text-primary size-3.5" />
              )}
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
