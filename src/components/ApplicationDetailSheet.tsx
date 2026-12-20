"use client";

import {
  getApplicationDetails,
  removeResume,
} from "@/app/actions/application";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { parseAgentMatchMeta } from "@/lib/agent-match";
import { detectSupportedAts } from "@/lib/ats";
import { type CurrencyCode } from "@/lib/currency";
import type { Application, Contact } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import ApplicationDetailHeader from "./applications/ApplicationDetailHeader";
import {
  ApplicationAiMatchCallout,
  ApplicationContactsSection,
  ApplicationMetadataGrid,
  ApplicationStatusTimeline,
  type StatusHistoryEntry,
} from "./applications/ApplicationDetailSections";

interface ApplicationDetailSheetProps {
  application: Application | null;
  currency: CurrencyCode;
  onClose: () => void;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
}

function splitAgentNotes(notes: string | null): {
  aiRationale: string | null;
  remainingNotes: string;
} {
  if (!notes) return { aiRationale: null, remainingNotes: "" };
  const lines = notes.split(/\r?\n/);
  const headerIdx = lines.findIndex((line) =>
    /^\[Agent Match Score:/i.test(line.trim()),
  );
  if (headerIdx === -1) {
    return { aiRationale: null, remainingNotes: notes.trim() };
  }

  const remaining: string[] = [];
  let aiRationale: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (i === headerIdx) continue;
    if (/^Tailored Resume:/i.test(trimmed)) continue;
    if (aiRationale === null && i > headerIdx && trimmed.length > 0) {
      aiRationale = trimmed;
      continue;
    }
    remaining.push(lines[i]);
  }
  return {
    aiRationale,
    remainingNotes: remaining.join("\n").trim(),
  };
}

export default function ApplicationDetailSheet({
  application,
  currency,
  onClose,
  onEdit,
  onDelete,
}: ApplicationDetailSheetProps) {
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [loading, setLoading] = useState(false);
  const [autoApplyingId, setAutoApplyingId] = useState<string | null>(null);
  const [removingResumeId, setRemovingResumeId] = useState<string | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const loadedAppIdRef = useRef<string | null>(null);

  const appId = application?.id ?? null;
  const appStatus = application?.status ?? null;
  const appUpdatedKey = application?.lastStatusChangeDate
    ? new Date(application.lastStatusChangeDate).getTime()
    : null;

  useEffect(() => {
    if (!appId) {
      loadedAppIdRef.current = null;
      return;
    }
    let cancelled = false;
    const isNewApp = loadedAppIdRef.current !== appId;
    if (isNewApp) {
      setLoading(true);
      setHistory([]);
      setContacts([]);
    }

    getApplicationDetails(appId)
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          loadedAppIdRef.current = appId;
          setHistory(res.statusHistory);
          setContacts(res.contacts);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch application details:", err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [appId, appStatus, appUpdatedKey]);

  const matchMeta = application ? parseAgentMatchMeta(application.notes) : null;
  const { aiRationale, remainingNotes } = application
    ? splitAgentNotes(application.notes)
    : { aiRationale: null, remainingNotes: "" };
  const supportedAts = application ? detectSupportedAts(application.url) : null;
  const autoApplying = Boolean(application && autoApplyingId === application.id);
  const removingResume = Boolean(
    application && removingResumeId === application.id,
  );

  const handleAutoApply = async () => {
    if (!application) return;
    const targetId = application.id;
    setAutoApplyingId(targetId);
    try {
      const res = await fetch(`/api/applications/${targetId}/auto-apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: false }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not start Auto-Apply.");
        return;
      }
      toast.success(data.message || "Auto-Apply started!");
    } catch {
      toast.error("Failed to start Auto-Apply.");
    } finally {
      setAutoApplyingId((curr) => (curr === targetId ? null : curr));
    }
  };

  const handleRemoveResume = async () => {
    if (!application) return;
    const targetId = application.id;
    setRemovingResumeId(targetId);
    try {
      const res = await removeResume(targetId);
      if (res.success) {
        toast.success("Resume removed.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to remove resume.");
      }
    } catch {
      toast.error("Failed to remove resume.");
    } finally {
      setRemovingResumeId((curr) => (curr === targetId ? null : curr));
    }
  };

  return (
    <Drawer
      direction={isDesktop ? "right" : "bottom"}
      open={application !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent className="flex max-h-[90dvh] flex-col pb-[env(safe-area-inset-bottom)] md:h-full md:max-h-none md:w-[460px] md:max-w-[460px] md:pb-0">
        {application && (
          <div className="flex h-full flex-col overflow-hidden">
            <ApplicationDetailHeader
              application={application}
              matchMeta={matchMeta}
              supportedAts={supportedAts}
              autoApplying={autoApplying}
              removingResume={removingResume}
              onAutoApply={handleAutoApply}
              onRemoveResume={handleRemoveResume}
              onClose={onClose}
              onEdit={onEdit}
              onDelete={onDelete}
            />

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <ApplicationMetadataGrid
                application={application}
                currency={currency}
              />

              {matchMeta && (
                <ApplicationAiMatchCallout
                  matchMeta={matchMeta}
                  aiRationale={aiRationale}
                />
              )}

              <div className="space-y-1.5">
                <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
                  Notes
                </h3>
                {remainingNotes ? (
                  <div className="bg-muted/40 border-border/60 rounded-xl border p-3.5 text-xs leading-relaxed whitespace-pre-wrap break-words">
                    {remainingNotes}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    {matchMeta
                      ? "No personal notes added yet."
                      : "No notes added yet."}
                  </p>
                )}
              </div>

              <ApplicationContactsSection
                company={application.company}
                contacts={contacts}
                loading={loading}
              />

              <ApplicationStatusTimeline
                application={application}
                history={history}
                loading={loading}
              />
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
