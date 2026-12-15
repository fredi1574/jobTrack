import type { CurrencyCode } from "@/lib/currency";
import type { ResumePreferences } from "@/lib/resume-preferences";

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: Date | string | null;
  createdAt: Date | string;
}

export interface AgentRunItem {
  id: string;
  trigger: string;
  status: string;
  totalRaw: number;
  freshCount: number;
  matchedCount: number;
  createdCount: number;
  minFitScore: number;
  errorMessage: string | null;
  startedAt: Date | string;
  finishedAt: Date | string | null;
}

export interface InitialSettings {
  telegramChatId: string;
  currency: CurrencyCode;
  agentMinFitScore: number;
  resumePreferences: ResumePreferences;
  hasGeminiApiKey: boolean;
  geminiApiKeyMasked: string;
  isOwner: boolean;
  inviteCodes: string[];
  appUrl: string;
  isOwnerFallbackEligible: boolean;
  masterResume: unknown;
  manualSearchConfigured: boolean;
  telegramBotConfigured: boolean;
  telegramBotUsername: string;
  apiKeys: ApiKeyItem[];
  agentRuns: AgentRunItem[];
}

export type SettingsSection = "search" | "resume" | "connections" | "api";

export const VALID_SECTIONS: SettingsSection[] = [
  "search",
  "resume",
  "connections",
  "api",
];

export function resolveSection(raw?: string | null): SettingsSection {
  if (raw && VALID_SECTIONS.includes(raw as SettingsSection)) {
    return raw as SettingsSection;
  }
  return "search";
}

export const SECTION_META: Record<
  SettingsSection,
  { title: string; description: string }
> = {
  search: {
    title: "Search Criteria",
    description:
      "Control which roles, seniority levels, locations, and work modes the AI discovery agent targets. Synced with Telegram /filters and /minscore.",
  },
  resume: {
    title: "Resume & AI Tailoring",
    description:
      "Manage your master resume and customize how tailored PDF resumes are generated. Synced with Telegram /resume.",
  },
  connections: {
    title: "Connections",
    description:
      "Connect Telegram alerts and your personal Google Gemini API key.",
  },
  api: {
    title: "Developer API",
    description:
      "Create personal Bearer tokens for local CLI scripts or external automations.",
  },
};

export function parseCsv(val: string): string[] {
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatUtcDate(value: Date | string | null): string {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Never";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}
