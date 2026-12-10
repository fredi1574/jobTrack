import {
  BadgeX,
  Bookmark,
  ClipboardList,
  Handshake,
  MailCheck,
  MessagesSquare,
} from "lucide-react";

export const POSSIBLE_APPLICATION_STATUSES = [
  "To Apply",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
] as const;

export const STATUS_COLORS: Record<string, string> = {
  "to apply":
    "bg-indigo-500/12 text-indigo-700 ring-1 ring-inset ring-indigo-500/25 hover:bg-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/25 dark:hover:bg-indigo-500/25",
  applied:
    "bg-sky-500/12 text-sky-700 ring-1 ring-inset ring-sky-500/25 hover:bg-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/25 dark:hover:bg-sky-500/25",
  assessment:
    "bg-amber-500/12 text-amber-700 ring-1 ring-inset ring-amber-500/25 hover:bg-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25 dark:hover:bg-amber-500/25",
  interview:
    "bg-purple-500/12 text-purple-700 ring-1 ring-inset ring-purple-500/25 hover:bg-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:ring-purple-400/25 dark:hover:bg-purple-500/25",
  offer:
    "bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/25 hover:bg-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25 dark:hover:bg-emerald-500/25",
  rejected:
    "bg-rose-500/12 text-rose-700 ring-1 ring-inset ring-rose-500/25 hover:bg-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25 dark:hover:bg-rose-500/25",
};

export const STATUS_ICONS: Record<string, React.ReactNode> = {
  "to apply": (
    <Bookmark className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
  ),
  applied: (
    <MailCheck className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
  ),
  assessment: (
    <ClipboardList className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
  ),
  interview: (
    <MessagesSquare className="size-3.5 shrink-0 text-purple-600 dark:text-purple-400" />
  ),
  offer: (
    <Handshake className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
  ),
  rejected: (
    <BadgeX className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
  ),
};

export const STATUS_CARD_COLORS: Record<string, string> = {
  total: "bg-card text-foreground border border-border/80",
  "to apply":
    "bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300",
  applied:
    "bg-sky-500/10 text-sky-700 border border-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300",
  assessment:
    "bg-amber-500/10 text-amber-700 border border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300",
  interview:
    "bg-purple-500/10 text-purple-700 border border-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300",
  offer:
    "bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300",
  rejected:
    "bg-rose-500/10 text-rose-700 border border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300",
};

export const TOAST_BACKGROUND_COLORS: Record<string, string> = {
  "to apply": "oklch(0.86 0.08 265)",
  applied: "oklch(0.83 0.10 230)",
  assessment: "oklch(0.91 0.17 98)",
  interview: "oklch(0.83 0.11 306)",
  offer: "oklch(0.87 0.14 154)",
  rejected: "oklch(0.81 0.10 20)",
};

export const TOAST_TEXT_COLORS: Record<string, string> = {
  "to apply": "oklch(0.45 0.18 265)",
  applied: "oklch(0.50 0.12 243)",
  assessment: "oklch(0.55 0.12 66)",
  interview: "oklch(0.50 0.24 302)",
  offer: "oklch(0.53 0.14 150)",
  rejected: "oklch(0.51 0.19 28)",
};
