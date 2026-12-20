"use client";

import {
  getMatchScoreBadgeClass,
  type AgentMatchMeta,
} from "@/lib/agent-match";
import { formatSalary, type CurrencyCode } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type { Application, Contact } from "@prisma/client";
import {
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { formatUtcDate } from "@/lib/date.utils";

export interface StatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  changedAt: string;
}

const TIMELINE_DOT_COLORS: Record<string, string> = {
  "to apply": "bg-indigo-500 ring-indigo-500/20",
  applied: "bg-sky-500 ring-sky-500/20",
  assessment: "bg-amber-500 ring-amber-500/20",
  interview: "bg-violet-500 ring-violet-500/20",
  offer: "bg-emerald-500 ring-emerald-500/20",
  rejected: "bg-rose-500 ring-rose-500/20",
};

function formatElapsedDays(prevDate: string, currDate: string): string | null {
  const prevMs = Date.parse(prevDate);
  const currMs = Date.parse(currDate);
  if (Number.isNaN(prevMs) || Number.isNaN(currMs)) return null;
  const diffDays = Math.round(
    Math.abs(currMs - prevMs) / (1000 * 60 * 60 * 24),
  );
  if (diffDays === 0) return "<1d";
  return `+${diffDays}d`;
}

export function ApplicationMetadataGrid({
  application,
  currency,
}: {
  application: Application;
  currency: CurrencyCode;
}) {
  return (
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
          {application.salary ? formatSalary(application.salary, currency) : "—"}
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
            <Clock className="size-3 text-purple-500" /> Interview Scheduled
          </span>
          <p className="font-medium tabular-nums">
            {new Date(application.interviewDate).toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}

export function ApplicationAiMatchCallout({
  matchMeta,
  aiRationale,
}: {
  matchMeta: AgentMatchMeta;
  aiRationale: string | null;
}) {
  return (
    <div className="border-primary/20 bg-primary/5 space-y-1.5 rounded-xl border p-3.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-primary inline-flex items-center gap-1.5 font-semibold">
          <Sparkles className="size-3.5" />
          AI Match Assessment
        </span>
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
            getMatchScoreBadgeClass(matchMeta.score),
          )}
        >
          {matchMeta.score}/100
          {matchMeta.track ? ` · ${matchMeta.track}` : ""}
        </span>
      </div>
      {aiRationale && (
        <p className="text-foreground/85 leading-relaxed">{aiRationale}</p>
      )}
    </div>
  );
}

export function ApplicationContactsSection({
  company,
  contacts,
  loading,
}: {
  company: string;
  contacts: Contact[];
  loading: boolean;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
        Contacts at {company}
      </h3>
      {loading ? (
        <div className="text-muted-foreground flex items-center gap-2 py-2 text-xs">
          <Loader2 className="size-3.5 animate-spin" /> Loading contacts...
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
  );
}

export function ApplicationStatusTimeline({
  application,
  history,
  loading,
}: {
  application: Application;
  history: StatusHistoryEntry[];
  loading: boolean;
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
        Status Timeline
      </h3>
      {loading ? (
        <div className="text-muted-foreground flex items-center gap-2 py-2 text-xs">
          <Loader2 className="size-3.5 animate-spin" /> Loading timeline...
        </div>
      ) : history.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          Last status update:{" "}
          {formatUtcDate(
            application.lastStatusChangeDate || application.appliedAt,
          )}
        </p>
      ) : (
        <ol className="border-border/70 ml-2.5 space-y-3 border-l pl-4">
          {history.map((entry, idx) => {
            const prevEntry = idx > 0 ? history[idx - 1] : null;
            const elapsed = prevEntry
              ? formatElapsedDays(prevEntry.changedAt, entry.changedAt)
              : null;
            const dotColor =
              TIMELINE_DOT_COLORS[entry.toStatus.toLowerCase()] ||
              "bg-primary ring-primary/20";

            return (
              <li key={entry.id} className="relative text-xs">
                <span
                  className={cn(
                    "absolute -left-[22px] top-1 size-2.5 rounded-full ring-4",
                    dotColor,
                  )}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex flex-wrap items-center gap-1.5 font-medium">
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
                    {elapsed && (
                      <span className="bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                        {elapsed}
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
                    {formatUtcDate(entry.changedAt)}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
