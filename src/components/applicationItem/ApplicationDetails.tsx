"use client";
import { removeResume } from "@/app/actions/application";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Application as PrismaApplication } from "@prisma/client";
import { formatDuration, intervalToDuration, isToday } from "date-fns";
import {
  Calendar,
  CalendarClock,
  Clock,
  Download,
  FileText,
  LinkIcon,
  NotebookPen,
  Trash,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

interface ApplicationDetailsProps {
  application: PrismaApplication;
}

export default function ApplicationDetails({
  application,
}: ApplicationDetailsProps) {
  const { id, notes, salary, status, interviewDate, resumeUrl, url } =
    application;
  const router = useRouter();
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [isRemovingResume, setIsRemovingResume] = useState(false);

  const handleConfirmDeleteResume = async () => {
    setIsRemovingResume(true);
    try {
      const result = await removeResume(id);
      if (result.success) {
        toast.success("Resume removed.");
        setConfirmRemoveOpen(false);
        router.refresh();
      } else {
        toast.error(result.error || "Failed to remove resume.");
      }
    } catch {
      toast.error("Failed to remove resume.");
    } finally {
      setIsRemovingResume(false);
    }
  };

  const interviewDateObj = interviewDate ? new Date(interviewDate) : null;
  const remainingText =
    interviewDateObj &&
    isToday(interviewDateObj) &&
    interviewDateObj > new Date()
      ? formatDuration(
          intervalToDuration({
            start: new Date(),
            end: interviewDateObj,
          }),
          { format: ["hours", "minutes"] },
        ) || "< 1 minute"
      : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-card h-full rounded-lg border border-gray-100 p-4 shadow-sm dark:border-gray-700">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-gray-100">
          <NotebookPen className="size-4" />
          Notes
        </h4>
        {notes ? (
          <div className="pl-1 break-words whitespace-pre-wrap text-gray-700 dark:text-gray-300">
            {notes}
          </div>
        ) : (
          <p className="pl-1 text-sm text-gray-500 italic dark:text-gray-400">
            No notes added.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
        {status === "Interview" && interviewDateObj && (
          <div className="bg-card flex flex-col gap-2 rounded-lg border border-gray-100 p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
            <h4 className="flex shrink-0 items-center gap-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              <CalendarClock className="size-4" />
              Interview Details
            </h4>
            <div className="flex flex-wrap items-center gap-2 text-sm sm:justify-end">
              <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                <Calendar className="h-4 w-4" />
                <span>
                  {`${String(interviewDateObj.getDate()).padStart(2, "0")}/${String(interviewDateObj.getMonth() + 1).padStart(2, "0")}/${interviewDateObj.getFullYear()}`}
                </span>
                {isToday(interviewDateObj) && (
                  <span className="ml-1 text-red-600 dark:text-red-400">
                    (Today)
                  </span>
                )}
              </div>
              <span className="text-gray-500">at</span>
              <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                <Clock className="h-4 w-4" />
                <span>
                  {`${String(interviewDateObj.getHours()).padStart(2, "0")}:${String(interviewDateObj.getMinutes()).padStart(2, "0")}`}
                </span>
              </div>
              {remainingText && (
                <div className="text-xs text-red-600 dark:text-red-400">
                  ({remainingText} remaining)
                </div>
              )}
            </div>
          </div>
        )}
        {salary && (
          <div className="bg-card flex items-center justify-between gap-2 rounded-lg border border-gray-100 p-3 shadow-sm dark:border-gray-700">
            <h4 className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              <span className="text-base leading-none font-semibold">₪</span>
              Salary
            </h4>
            <p className="flex items-center text-sm font-medium tabular-nums text-gray-900 dark:text-gray-100">
              ₪{salary.toLocaleString("en-IL")}
            </p>
          </div>
        )}
        <div className="bg-card flex flex-col gap-2.5 rounded-lg border border-gray-100 p-3 shadow-sm dark:border-gray-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              <FileText className="size-4" />
              <span>Resume</span>
            </div>
            {resumeUrl ? (
              <div className="flex items-center gap-2">
                <a
                  href={resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="inline-flex items-center gap-1.5 text-sm text-blue-600 transition-colors hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
                >
                  <Download className="size-4" />
                  View Resume
                </a>
                <button
                  type="button"
                  aria-label="Remove resume"
                  onClick={() => setConfirmRemoveOpen(true)}
                  className="flex size-8 cursor-pointer items-center justify-center rounded text-gray-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20"
                >
                  <Trash className="size-4" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-gray-500 italic sm:text-sm dark:text-gray-400">
                No resume uploaded.
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <div className="flex shrink-0 items-center gap-2 text-sm font-medium text-gray-900 dark:text-gray-100">
              <LinkIcon className="size-4" />
              <span>Job Link</span>
            </div>
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 truncate text-sm text-blue-600 transition-colors hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
              >
                {url}
              </a>
            ) : (
              <p className="text-xs text-gray-500 italic sm:text-sm dark:text-gray-400">
                No job link added.
              </p>
            )}
          </div>
        </div>
      </div>

      <Dialog open={confirmRemoveOpen} onOpenChange={setConfirmRemoveOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Remove Resume</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete this resume file? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmRemoveOpen(false)}
              disabled={isRemovingResume}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDeleteResume}
              disabled={isRemovingResume}
            >
              {isRemovingResume ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
