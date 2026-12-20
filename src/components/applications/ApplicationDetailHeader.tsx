"use client";

import StatusDropdown from "@/components/applicationItem/StatusDropdown";
import { Button } from "@/components/ui/button";
import { DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import {
  getMatchScoreBadgeClass,
  type AgentMatchMeta,
} from "@/lib/agent-match";
import { getAtsDisplayName, type SupportedAts } from "@/lib/ats";
import { cn } from "@/lib/utils";
import type { Application } from "@prisma/client";
import {
  Bot,
  ExternalLink,
  FileText,
  Loader2,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import CompanyAvatar from "../CompanyAvatar";

interface ApplicationDetailHeaderProps {
  application: Application;
  matchMeta: AgentMatchMeta | null;
  supportedAts: SupportedAts | null;
  autoApplying: boolean;
  removingResume: boolean;
  onAutoApply: () => void;
  onRemoveResume: () => void;
  onClose: () => void;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
}

export default function ApplicationDetailHeader({
  application,
  matchMeta,
  supportedAts,
  autoApplying,
  removingResume,
  onAutoApply,
  onRemoveResume,
  onClose,
  onEdit,
  onDelete,
}: ApplicationDetailHeaderProps) {
  return (
    <div className="from-primary/6 via-muted/30 to-background border-border/70 shrink-0 border-b bg-gradient-to-b px-5 py-4">
      <div className="flex items-start gap-3">
        <CompanyAvatar
          company={application.company}
          url={application.url}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <DrawerTitle className="truncate text-base font-semibold tracking-tight">
            {application.company}
          </DrawerTitle>
          <DrawerDescription className="text-muted-foreground truncate text-sm">
            {application.position}
          </DrawerDescription>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusDropdown application={application} />
        {matchMeta && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
              getMatchScoreBadgeClass(matchMeta.score),
            )}
          >
            <Sparkles className="size-3" />
            {matchMeta.score}% fit
            {matchMeta.track ? ` · ${matchMeta.track}` : ""}
          </span>
        )}
      </div>

      {/* Action Buttons */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {application.url && (
          <Button variant="default" size="sm" asChild className="h-8 text-xs">
            <a href={application.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 size-3.5" />
              Job Posting
            </a>
          </Button>
        )}
        {supportedAts && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={autoApplying}
            onClick={onAutoApply}
            title={`Auto-Apply via ${getAtsDisplayName(supportedAts)}`}
            className="h-8 cursor-pointer text-xs"
          >
            {autoApplying ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Bot className="mr-1.5 size-3.5" />
            )}
            {autoApplying ? "Starting…" : "Auto-Apply"}
          </Button>
        )}
        {application.resumeUrl && (
          <div className="inline-flex items-center">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="h-8 rounded-r-none border-r-0 text-xs"
            >
              <a
                href={application.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FileText className="mr-1.5 size-3.5" />
                Tailored CV
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={removingResume}
              onClick={onRemoveResume}
              title="Remove attached resume"
              aria-label="Remove attached resume"
              className="h-8 rounded-l-none px-2 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
            >
              {removingResume ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <X className="size-3" />
              )}
            </Button>
          </div>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          onClick={() => {
            onClose();
            onEdit(application);
          }}
        >
          <Pencil className="mr-1.5 size-3.5" />
          Edit
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
          onClick={() => {
            onClose();
            onDelete(application);
          }}
        >
          <Trash2 className="mr-1 size-3.5" />
          Delete
        </Button>
      </div>
    </div>
  );
}
