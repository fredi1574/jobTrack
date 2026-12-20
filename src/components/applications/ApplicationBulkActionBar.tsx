"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { POSSIBLE_APPLICATION_STATUSES, STATUS_ICONS } from "@/lib/constants";
import type { ApplicationStatus } from "@/types/application";
import { ArrowRightLeft, Loader2, Trash2, X } from "lucide-react";

interface ApplicationBulkActionBarProps {
  selectedCount: number;
  isBulkPending: boolean;
  deleteConfirmOpen: boolean;
  onDeleteConfirmOpenChange: (open: boolean) => void;
  onBulkMove: (status: ApplicationStatus) => void;
  onConfirmBulkDelete: () => void;
  onClearSelection: () => void;
}

export default function ApplicationBulkActionBar({
  selectedCount,
  isBulkPending,
  deleteConfirmOpen,
  onDeleteConfirmOpenChange,
  onBulkMove,
  onConfirmBulkDelete,
  onClearSelection,
}: ApplicationBulkActionBarProps) {
  return (
    <>
      {selectedCount > 0 && (
        <div className="fixed inset-x-4 bottom-20 z-30 mx-auto flex max-w-lg items-center justify-between gap-2 rounded-xl border border-border bg-card/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md md:bottom-6">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
              {selectedCount}
            </span>
            <span>selected</span>
          </div>

          <div className="flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBulkPending}
                  className="h-8 text-xs"
                >
                  {isBulkPending ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <ArrowRightLeft className="mr-1.5 size-3.5" />
                  )}
                  Move to
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 p-1">
                {POSSIBLE_APPLICATION_STATUSES.map((statusOption) => (
                  <DropdownMenuItem
                    key={statusOption}
                    onSelect={() => onBulkMove(statusOption)}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium"
                  >
                    {STATUS_ICONS[statusOption.toLowerCase()]}
                    <span>{statusOption}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBulkPending}
              onClick={() => onDeleteConfirmOpenChange(true)}
              className="h-8 text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
            >
              <Trash2 className="mr-1 size-3.5" />
              Delete
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBulkPending}
              onClick={onClearSelection}
              aria-label="Clear selection"
              className="size-8 p-0"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={deleteConfirmOpen}
        onOpenChange={onDeleteConfirmOpenChange}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {selectedCount} selected application
              {selectedCount === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone and will permanently delete the
              selected applications and any attached resumes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isBulkPending}
              onClick={() => onDeleteConfirmOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isBulkPending}
              onClick={onConfirmBulkDelete}
            >
              {isBulkPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
