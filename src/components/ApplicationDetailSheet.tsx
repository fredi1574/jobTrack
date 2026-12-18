"use client";

import {
  getApplicationDetails,
  removeResume,
} from "@/app/actions/application";
import StatusDropdown from "@/components/applicationItem/StatusDropdown";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  getMatchScoreBadgeClass,
  parseAgentMatchMeta,
} from "@/lib/agent-match";
import CompanyAvatar from "./CompanyAvatar";
import { detectSupportedAts, getAtsDisplayName } from "@/lib/ats";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { Application, Contact } from "@prisma/client";
import {
  ArrowRight,
  Bot,
  Building2,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Sparkles,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface StatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  changedAt: string;
}

interface ApplicationDetailSheetProps {
  application: Application | null;
  currency: CurrencyCode;
  onClose: () => void;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
}

function formatUtcDate(dateInput: Date | string | null): string {
  if (!dateInput) return "—";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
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
            {/* Header */}
            <div className="border-border/70 shrink-0 border-b px-5 py-4">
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
                    <a
                      href={application.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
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
                    onClick={handleAutoApply}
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
                      onClick={handleRemoveResume}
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

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Metadata Grid */}
              <div className="border-border/60 grid grid-cols-2 gap-3 rounded-xl border p-3.5 text-xs">
                <div className="space-y-0.5">
                  <span className="text-muted-foreground inline-flex items-center gap-1">
                    <MapPin className="size-3" /> Location
                  </span>
                  <p className="font-medium">{application.location || "—"}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-muted-foreground inline-flex items-center gap-1">
                    <Calendar className="size-3" /> Applied
                  </span>
                  <p className="font-medium tabular-nums">
                    {formatUtcDate(application.appliedAt)}
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-muted-foreground inline-flex items-center gap-1">
                    <Wallet className="size-3" /> Salary
                  </span>
                  <p className="font-medium tabular-nums">
                    {application.salary
                      ? formatSalary(application.salary, currency)
                      : "—"}
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-muted-foreground inline-flex items-center gap-1">
                    <Globe className="size-3" /> Source
                  </span>
                  <p className="font-medium">{application.jobSource || "—"}</p>
                </div>
                {application.interviewDate && (
                  <div className="col-span-2 space-y-0.5 border-t pt-2.5">
                    <span className="text-muted-foreground inline-flex items-center gap-1">
                      <Clock className="size-3 text-purple-500" /> Interview
                      Scheduled
                    </span>
                    <p className="font-medium tabular-nums">
                      {new Date(application.interviewDate).toLocaleString()}
                    </p>
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                  Notes
                </h3>
                {application.notes ? (
                  <div className="bg-muted/40 border-border/60 rounded-xl border p-3.5 text-xs leading-relaxed whitespace-pre-wrap break-words">
                    {application.notes}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    No notes added yet.
                  </p>
                )}
              </div>

              {/* Linked & Company Contacts */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                  Contacts at {application.company}
                </h3>
                {loading ? (
                  <div className="text-muted-foreground flex items-center gap-2 py-2 text-xs">
                    <Loader2 className="size-3.5 animate-spin" /> Loading
                    contacts...
                  </div>
                ) : contacts.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    No linked or company-matched contacts yet.
                  </p>
                ) : (
                  <div className="divide-border/60 border-border/60 divide-y rounded-xl border">
                    {contacts.map((contact) => (
                      <div key={contact.id} className="space-y-1 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <User className="text-muted-foreground size-3.5" />
                            {contact.name}
                          </span>
                          {contact.position && (
                            <span className="text-muted-foreground truncate">
                              {contact.position}
                            </span>
                          )}
                        </div>
                        <div className="text-muted-foreground flex flex-wrap items-center gap-3">
                          {contact.email && (
                            <a
                              href={`mailto:${contact.email}`}
                              className="hover:text-primary inline-flex items-center gap-1 underline-offset-2 hover:underline"
                            >
                              <Mail className="size-3" />
                              {contact.email}
                            </a>
                          )}
                          {contact.phone && (
                            <a
                              href={`tel:${contact.phone}`}
                              className="hover:text-primary inline-flex items-center gap-1 underline-offset-2 hover:underline"
                            >
                              <Phone className="size-3" />
                              {contact.phone}
                            </a>
                          )}
                          {contact.company && (
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="size-3" />
                              {contact.company}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status Timeline */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                  Status Timeline
                </h3>
                {loading ? (
                  <div className="text-muted-foreground flex items-center gap-2 py-2 text-xs">
                    <Loader2 className="size-3.5 animate-spin" /> Loading
                    timeline...
                  </div>
                ) : history.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    Last status update:{" "}
                    {formatUtcDate(
                      application.lastStatusChangeDate || application.appliedAt,
                    )}
                  </p>
                ) : (
                  <ol className="border-border/70 ml-2 space-y-2.5 border-l pl-4">
                    {history.map((entry) => (
                      <li key={entry.id} className="relative text-xs">
                        <span className="bg-primary absolute -left-[21px] top-1 size-2 rounded-full" />
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            {entry.fromStatus ? (
                              <>
                                <span className="text-muted-foreground">
                                  {entry.fromStatus}
                                </span>
                                <ArrowRight className="text-muted-foreground size-3" />
                                <span>{entry.toStatus}</span>
                              </>
                            ) : (
                              <span>Created as {entry.toStatus}</span>
                            )}
                          </span>
                          <span className="text-muted-foreground text-[11px] tabular-nums">
                            {formatUtcDate(entry.changedAt)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
