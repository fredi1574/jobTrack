"use client";

import {
  clearGeminiApiKey,
  createApiKey,
  revokeApiKey,
  sendTestNotification,
  updateGeminiApiKey,
  updateMasterResumeJson,
  updateNotificationSettings,
  updateResumePreferences,
} from "@/app/actions/settings";
import { SETTINGS_SUBMENU } from "@/components/SidebarNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatSeniorityLabel,
  formatTrackLabel,
  formatWorkModeLabel,
  RESUME_TRACKS,
  SENIORITY_LEVELS,
  WORK_MODES,
  type ResumePreferences,
  type ResumeTrack,
  type SeniorityLevel,
  type WorkMode,
} from "@/lib/resume-preferences";
import { cn } from "@/lib/utils";
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileUp,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: Date | string | null;
  createdAt: Date | string;
}

interface SettingsClientProps {
  initialSettings: {
    telegramChatId: string;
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
  };
  initialSection?: string;
}

type SettingsSection = "search" | "resume" | "connections" | "api";

const VALID_SECTIONS: SettingsSection[] = [
  "search",
  "resume",
  "connections",
  "api",
];

function resolveSection(raw?: string | null): SettingsSection {
  if (raw && VALID_SECTIONS.includes(raw as SettingsSection)) {
    return raw as SettingsSection;
  }
  return "search";
}

const SECTION_META: Record<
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

function formatDate(value: Date | string | null): string {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Never";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-3 py-6 md:grid-cols-[240px_1fr] md:gap-8">
      <div className="space-y-1">
        <div className="text-foreground text-sm font-medium">{title}</div>
        {description && (
          <p className="text-muted-foreground text-xs leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  );
}

export default function SettingsClient({
  initialSettings,
  initialSection,
}: SettingsClientProps) {
  const searchParams = useSearchParams();
  const activeSection = resolveSection(
    searchParams.get("section") ?? initialSection,
  );

  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>(initialSettings.apiKeys);
  const [newKeyName, setNewKeyName] = useState("");
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [telegramChatId, setTelegramChatId] = useState(
    initialSettings.telegramChatId,
  );
  const [savedChatId, setSavedChatId] = useState(
    initialSettings.telegramChatId,
  );
  const [agentMinFitScore, setAgentMinFitScore] = useState(
    String(initialSettings.agentMinFitScore),
  );

  const [preferredTrack, setPreferredTrack] = useState<ResumeTrack>(
    initialSettings.resumePreferences.preferredTrack,
  );
  const [aiSummaryTailoring, setAiSummaryTailoring] = useState(
    initialSettings.resumePreferences.aiSummaryTailoring,
  );
  const [customHeadline, setCustomHeadline] = useState(
    initialSettings.resumePreferences.customHeadline ?? "",
  );
  const [highlightedSkillsText, setHighlightedSkillsText] = useState(
    initialSettings.resumePreferences.highlightedSkills.join(", "),
  );
  const [tailoringNote, setTailoringNote] = useState(
    initialSettings.resumePreferences.tailoringNote ?? "",
  );
  const [targetRolesText, setTargetRolesText] = useState(
    initialSettings.resumePreferences.targetRoles.join(", "),
  );
  const [excludeRolesText, setExcludeRolesText] = useState(
    initialSettings.resumePreferences.excludeRoles.join(", "),
  );
  const [targetLocationsText, setTargetLocationsText] = useState(
    initialSettings.resumePreferences.targetLocations.join(", "),
  );
  const [seniorityLevels, setSeniorityLevels] = useState<SeniorityLevel[]>(
    initialSettings.resumePreferences.seniorityLevels,
  );
  const [workModes, setWorkModes] = useState<WorkMode[]>(
    initialSettings.resumePreferences.workModes,
  );
  const [enableGeminiSearch, setEnableGeminiSearch] = useState(
    initialSettings.resumePreferences.enableGeminiSearch,
  );
  const [notifyOnEmpty, setNotifyOnEmpty] = useState(
    initialSettings.resumePreferences.notifyOnEmpty,
  );
  const [isSavingEmptyNotif, startSaveEmptyNotif] = useTransition();

  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [hasGeminiApiKey, setHasGeminiApiKey] = useState(
    initialSettings.hasGeminiApiKey,
  );
  const [geminiApiKeyMasked, setGeminiApiKeyMasked] = useState(
    initialSettings.geminiApiKeyMasked,
  );

  const [masterResumeText, setMasterResumeText] = useState(
    initialSettings.masterResume
      ? JSON.stringify(initialSettings.masterResume, null, 2)
      : "",
  );
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [isRunningSearch, setIsRunningSearch] = useState(false);
  const [searchTriggeredAt, setSearchTriggeredAt] = useState<string | null>(
    null,
  );
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);

  const [isCreatingKey, startCreateKey] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isSavingNotif, startSaveNotif] = useTransition();
  const [isTestingNotif, startTestNotif] = useTransition();
  const [isSavingResume, startSaveResume] = useTransition();
  const [isSavingSearch, startSaveSearch] = useTransition();
  const [isSavingGemini, startSaveGemini] = useTransition();
  const [isSavingMasterResume, startSaveMasterResume] = useTransition();

  const parseCsv = (val: string) =>
    val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const buildCurrentPreferences = (): ResumePreferences => ({
    preferredTrack,
    aiSummaryTailoring,
    customHeadline: customHeadline.trim() || null,
    highlightedSkills: parseCsv(highlightedSkillsText),
    tailoringNote: tailoringNote.trim() || null,
    targetRoles: parseCsv(targetRolesText),
    excludeRoles: parseCsv(excludeRolesText),
    targetLocations: parseCsv(targetLocationsText),
    seniorityLevels,
    workModes,
    enableGeminiSearch,
    notifyOnEmpty,
  });

  const syncSavedPreferences = (saved: ResumePreferences) => {
    setHighlightedSkillsText(saved.highlightedSkills.join(", "));
    setTargetRolesText(saved.targetRoles.join(", "));
    setExcludeRolesText(saved.excludeRoles.join(", "));
    setTargetLocationsText(saved.targetLocations.join(", "));
    setSeniorityLevels(saved.seniorityLevels);
    setWorkModes(saved.workModes);
    setEnableGeminiSearch(saved.enableGeminiSearch);
    setNotifyOnEmpty(saved.notifyOnEmpty);
  };

  const handleToggleNotifyOnEmpty = (next: boolean) => {
    setNotifyOnEmpty(next);
    startSaveEmptyNotif(async () => {
      const res = await updateResumePreferences({
        ...buildCurrentPreferences(),
        notifyOnEmpty: next,
      });
      if (res.success && res.resumePreferences) {
        syncSavedPreferences(res.resumePreferences);
        toast.success(
          next
            ? "You'll be notified on Telegram even when scheduled searches find 0 new matches."
            : "Empty scheduled search summaries muted.",
        );
      } else {
        setNotifyOnEmpty(!next);
        toast.error(res.error || "Failed to update notification preference.");
      }
    });
  };

  const toggleSeniority = (level: SeniorityLevel) => {
    setSeniorityLevels((prev) =>
      prev.includes(level) ? prev.filter((x) => x !== level) : [...prev, level],
    );
  };

  const toggleWorkMode = (mode: WorkMode) => {
    setWorkModes((prev) =>
      prev.includes(mode) ? prev.filter((x) => x !== mode) : [...prev, mode],
    );
  };

  const handleSaveSearchCriteria = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedScore = Number(agentMinFitScore);
    if (
      agentMinFitScore.trim() === "" ||
      !Number.isInteger(parsedScore) ||
      parsedScore < 0 ||
      parsedScore > 100
    ) {
      toast.error(
        "Minimum AI match score must be a whole number between 0 and 100.",
      );
      return;
    }

    startSaveSearch(async () => {
      const [prefRes, scoreRes] = await Promise.all([
        updateResumePreferences(buildCurrentPreferences()),
        updateNotificationSettings({
          telegramChatId: savedChatId,
          agentMinFitScore: parsedScore,
        }),
      ]);

      if (prefRes.success && prefRes.resumePreferences && scoreRes.success) {
        syncSavedPreferences(prefRes.resumePreferences);
        toast.success(
          "Search criteria saved (synced with Telegram /filters & /minscore).",
        );
      } else {
        toast.error(
          (!prefRes.success && prefRes.error) ||
            (!scoreRes.success && scoreRes.error) ||
            "Failed to save search criteria.",
        );
      }
    });
  };

  const handleResetSearchCriteria = () => {
    startSaveSearch(async () => {
      const res = await updateResumePreferences({
        ...buildCurrentPreferences(),
        targetRoles: [],
        excludeRoles: [],
        targetLocations: [],
        seniorityLevels: [],
        workModes: [],
        enableGeminiSearch: false,
      });
      if (res.success && res.resumePreferences) {
        syncSavedPreferences(res.resumePreferences);
        toast.success("Search criteria reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset search criteria.");
      }
    });
  };

  const handleSaveResumePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    startSaveResume(async () => {
      const res = await updateResumePreferences(buildCurrentPreferences());
      if (res.success && res.resumePreferences) {
        syncSavedPreferences(res.resumePreferences);
        toast.success(
          "Resume tailoring preferences saved (synced with Telegram /resume).",
        );
      } else {
        toast.error(res.error || "Failed to save resume preferences.");
      }
    });
  };

  const handleResetResumePreferences = () => {
    startSaveResume(async () => {
      const res = await updateResumePreferences({
        ...buildCurrentPreferences(),
        preferredTrack: DEFAULT_RESUME_PREFERENCES.preferredTrack,
        aiSummaryTailoring: DEFAULT_RESUME_PREFERENCES.aiSummaryTailoring,
        customHeadline: null,
        highlightedSkills: [],
        tailoringNote: null,
      });
      if (res.success && res.resumePreferences) {
        setPreferredTrack("auto");
        setAiSummaryTailoring(true);
        setCustomHeadline("");
        setHighlightedSkillsText("");
        setTailoringNote("");
        toast.success("Resume tailoring preferences reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset resume preferences.");
      }
    });
  };

  const handleCreateKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast.error("Please enter a name for your API key.");
      return;
    }

    startCreateKey(async () => {
      const res = await createApiKey(newKeyName);
      if (res.success && res.apiKey && res.rawKey) {
        setApiKeys((prev) => [res.apiKey!, ...prev]);
        setNewlyCreatedKey(res.rawKey);
        setCopiedKey(false);
        setNewKeyName("");
        toast.success("API key created! Copy it now — it won't be shown again.");
      } else {
        toast.error(res.error || "Failed to create API key.");
      }
    });
  };

  const handleCopyKey = async () => {
    if (!newlyCreatedKey) return;
    try {
      await navigator.clipboard.writeText(newlyCreatedKey);
      setCopiedKey(true);
      toast.success("API key copied to clipboard.");
    } catch {
      toast.error("Failed to copy API key.");
    }
  };

  const handleRevokeKey = async (id: string) => {
    setRevokingId(id);
    try {
      const res = await revokeApiKey(id);
      if (res.success) {
        setApiKeys((prev) => prev.filter((k) => k.id !== id));
        toast.success("API key revoked.");
      } else {
        toast.error(res.error || "Failed to revoke API key.");
      }
    } finally {
      setRevokingId(null);
    }
  };

  const handleSaveNotifications = (e: React.FormEvent) => {
    e.preventDefault();
    startSaveNotif(async () => {
      const res = await updateNotificationSettings({ telegramChatId });
      if (res.success) {
        setSavedChatId(telegramChatId.trim());
        toast.success("Telegram settings saved.");
      } else {
        toast.error(res.error || "Failed to save Telegram settings.");
      }
    });
  };

  const handleTestNotification = () => {
    startTestNotif(async () => {
      const res = await sendTestNotification();
      if (res.success) {
        toast.success("Test message sent! Check Telegram on your phone.");
      } else {
        toast.error(res.error || "Failed to send test message.");
      }
    });
  };

  const handleSaveGeminiKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!geminiApiKeyInput.trim()) {
      toast.error("Please paste your Gemini API key.");
      return;
    }
    startSaveGemini(async () => {
      const res = await updateGeminiApiKey(geminiApiKeyInput);
      if (res.success) {
        setHasGeminiApiKey(true);
        setGeminiApiKeyMasked(res.masked);
        setGeminiApiKeyInput("");
        toast.success("Gemini API key encrypted and saved.");
      } else {
        toast.error(res.error || "Failed to save Gemini API key.");
      }
    });
  };

  const handleRemoveGeminiKey = () => {
    startSaveGemini(async () => {
      const res = await clearGeminiApiKey();
      if (res.success) {
        setHasGeminiApiKey(false);
        setGeminiApiKeyMasked("");
        toast.success("Gemini API key removed.");
      } else {
        toast.error(res.error || "Failed to remove Gemini API key.");
      }
    });
  };

  const handleUploadPdfResume = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsParsingPdf(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/settings/parse-resume", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to parse PDF resume.");
        return;
      }
      setMasterResumeText(JSON.stringify(data.masterResume, null, 2));
      toast.success("PDF resume parsed with Gemini and saved!");
    } catch {
      toast.error("Failed to upload PDF resume.");
    } finally {
      setIsParsingPdf(false);
    }
  };

  const handleSaveMasterResume = (e: React.FormEvent) => {
    e.preventDefault();
    startSaveMasterResume(async () => {
      const res = await updateMasterResumeJson(masterResumeText);
      if (res.success) {
        toast.success(
          masterResumeText.trim()
            ? "Master resume JSON saved."
            : "Master resume cleared.",
        );
      } else {
        toast.error(res.error || "Failed to save master resume.");
      }
    });
  };

  const handleCopyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(key);
      toast.success(`${label} copied to clipboard.`);
      setTimeout(() => {
        setCopiedInvite((curr) => (curr === key ? null : curr));
      }, 2500);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}.`);
    }
  };

  const handleRunJobSearchNow = async () => {
    setIsRunningSearch(true);
    try {
      const res = await fetch("/api/agent/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to start job search.");
        return;
      }
      setSearchTriggeredAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      toast.success(
        data.message ||
          "Job search started! Check your dashboard or Telegram in 1–2 minutes.",
      );
    } catch {
      toast.error("Failed to start job search. Please try again.");
    } finally {
      setIsRunningSearch(false);
    }
  };

  const isTelegramReady = Boolean(
    initialSettings.telegramBotConfigured && savedChatId,
  );
  const isGeminiReady = Boolean(
    hasGeminiApiKey || initialSettings.isOwnerFallbackEligible,
  );
  const isResumeReady = Boolean(masterResumeText.trim());
  const meta = SECTION_META[activeSection];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-10 md:py-10">
      {/* Top Page Header */}
      <div className="border-border/70 flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
            <span>Settings</span>
            <span>/</span>
            <span className="text-foreground">{meta.title}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {meta.title}
          </h1>
          <p className="text-muted-foreground max-w-xl text-sm">
            {meta.description}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
          <Button
            type="button"
            size="sm"
            onClick={handleRunJobSearchNow}
            disabled={
              isRunningSearch || !initialSettings.manualSearchConfigured
            }
            title={
              !initialSettings.manualSearchConfigured
                ? "Add GITHUB_ACTIONS_TOKEN in server environment variables to enable on-demand search"
                : "Run the AI job discovery agent now for your account"
            }
            className="w-full sm:w-auto"
          >
            {isRunningSearch ? (
              <Loader2 className="mr-2 size-3.5 animate-spin" />
            ) : (
              <Search className="mr-2 size-3.5" />
            )}
            {isRunningSearch ? "Starting..." : "Search Jobs Now"}
          </Button>
          {searchTriggeredAt ? (
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
              Started at {searchTriggeredAt} — results in 1–2 min
            </span>
          ) : (
            <div className="text-muted-foreground flex items-center gap-3 text-[11px]">
              <Link
                href="/settings?section=connections"
                className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isTelegramReady ? "bg-emerald-500" : "bg-amber-500",
                  )}
                />
                Telegram
              </Link>
              <Link
                href="/settings?section=connections"
                className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isGeminiReady ? "bg-emerald-500" : "bg-amber-500",
                  )}
                />
                Gemini
              </Link>
              <Link
                href="/settings?section=resume"
                className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isResumeReady ? "bg-emerald-500" : "bg-amber-500",
                  )}
                />
                Resume
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile-only compact section switcher (desktop uses sidebar submenu) */}
      <div className="border-border/60 -mx-4 flex gap-1.5 overflow-x-auto border-b px-4 py-2.5 md:hidden">
        {SETTINGS_SUBMENU.map((item) => {
          const active = activeSection === item.section;
          return (
            <Link
              key={item.section}
              href={item.href}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/70 text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {/* SECTION 1: SEARCH CRITERIA */}
      {activeSection === "search" && (
        <form
          onSubmit={handleSaveSearchCriteria}
          className="divide-border/60 divide-y"
        >
          <SettingRow
            title="Seniority levels"
            description="Unselected levels are automatically excluded. Leave empty for default Junior."
          >
            <div className="flex flex-wrap gap-2">
              {SENIORITY_LEVELS.map((level) => {
                const active = seniorityLevels.includes(level);
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => toggleSeniority(level)}
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {formatSeniorityLabel(level)}
                  </button>
                );
              })}
            </div>
          </SettingRow>

          <SettingRow
            title="Work modes"
            description="Remote roles automatically filter out mismatched regions (e.g. US-only)."
          >
            <div className="flex flex-wrap gap-2">
              {WORK_MODES.map((mode) => {
                const active = workModes.includes(mode);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => toggleWorkMode(mode)}
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {formatWorkModeLabel(mode)}
                  </button>
                );
              })}
            </div>
          </SettingRow>

          <SettingRow
            title="Roles & exclusions"
            description="Comma-separated title keywords to match or ignore across all job boards."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="targetRoles" className="text-xs">
                  Target roles
                </Label>
                <Input
                  id="targetRoles"
                  placeholder="e.g. devops, full stack, backend, python, react"
                  value={targetRolesText}
                  onChange={(e) => setTargetRolesText(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="excludeRoles" className="text-xs">
                  Extra exclusions
                </Label>
                <Input
                  id="excludeRoles"
                  placeholder="e.g. unpaid, sales, helpdesk, security clearance"
                  value={excludeRolesText}
                  onChange={(e) => setExcludeRolesText(e.target.value)}
                />
              </div>
            </div>
          </SettingRow>

          <SettingRow
            title="Locations & match threshold"
            description="First location gets highest priority. Only jobs scoring at or above your threshold are saved."
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
              <div className="space-y-1.5">
                <Label htmlFor="targetLocations" className="text-xs">
                  Target locations
                </Label>
                <Input
                  id="targetLocations"
                  placeholder="e.g. Tel Aviv, Ramat Gan, Herzliya, Central Israel, Israel"
                  value={targetLocationsText}
                  onChange={(e) => setTargetLocationsText(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agentMinFitScore" className="text-xs">
                  Min AI score (0–100)
                </Label>
                <Input
                  id="agentMinFitScore"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  placeholder="70"
                  value={agentMinFitScore}
                  onChange={(e) => setAgentMinFitScore(e.target.value)}
                />
              </div>
            </div>
          </SettingRow>

          <SettingRow
            title="Gemini Web Search"
            description="Runs multi-query Google Search across Comeet, Israeli job boards & startup career pages using your Gemini key."
          >
            <label
              htmlFor="enableGeminiSearch"
              className="flex cursor-pointer items-center gap-2.5 text-sm"
            >
              <input
                id="enableGeminiSearch"
                type="checkbox"
                checked={enableGeminiSearch}
                onChange={(e) => setEnableGeminiSearch(e.target.checked)}
                className="accent-primary size-4 rounded"
              />
              <span>
                {enableGeminiSearch
                  ? "Enabled — search the broader web in addition to ATS boards & LinkedIn"
                  : "Disabled — use ATS boards, LinkedIn, Remotive & Israeli boards only"}
              </span>
            </label>
          </SettingRow>

          <div className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSavingSearch}
              onClick={handleResetSearchCriteria}
              className="text-muted-foreground w-full sm:w-auto"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              Reset defaults
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSavingSearch}
              className="w-full sm:w-auto"
            >
              {isSavingSearch ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      )}

      {/* SECTION 2: RESUME & AI TAILORING */}
      {activeSection === "resume" && (
        <div className="divide-border/60 divide-y">
          <SettingRow
            title={
              <span className="inline-flex items-center gap-2">
                Master resume
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                    isResumeReady
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {isResumeReady ? "Ready" : "Not uploaded"}
                </span>
              </span>
            }
            description="Upload a PDF resume to auto-extract structured JSON using your Gemini key."
          >
            <div className="flex flex-wrap items-center gap-3">
              <label className="border-border bg-background hover:bg-accent hover:text-accent-foreground inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors">
                <FileUp className="size-4" />
                {isParsingPdf
                  ? "Parsing PDF..."
                  : isResumeReady
                    ? "Replace PDF"
                    : "Upload PDF"}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  disabled={isParsingPdf || !isGeminiReady}
                  onChange={handleUploadPdfResume}
                />
              </label>
              {!isGeminiReady && (
                <Link
                  href="/settings?section=connections"
                  className="text-primary text-xs underline underline-offset-2"
                >
                  Add Gemini API key first
                </Link>
              )}
            </div>

            <details
              open={!isResumeReady}
              className="group border-border/70 rounded-lg border"
            >
              <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium select-none">
                <span>View / edit raw Master Resume JSON</span>
                <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <form
                onSubmit={handleSaveMasterResume}
                className="border-border/70 space-y-2.5 border-t p-3"
              >
                <textarea
                  id="masterResumeJson"
                  rows={8}
                  placeholder='Upload a PDF above or paste your master-resume.json here (must include "contact.fullName")...'
                  value={masterResumeText}
                  onChange={(e) => setMasterResumeText(e.target.value)}
                  className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 font-mono text-xs focus-visible:ring-1 focus-visible:outline-none"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingMasterResume}
                >
                  {isSavingMasterResume ? "Saving..." : "Save JSON"}
                </Button>
              </form>
            </details>
          </SettingRow>

          <form
            onSubmit={handleSaveResumePreferences}
            className="divide-border/60 divide-y"
          >
            <SettingRow
              title="Preferred track & summary"
              description="Let Gemini pick the best track per role or lock a specific track."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  id="preferredTrack"
                  value={preferredTrack}
                  onChange={(e) =>
                    setPreferredTrack(e.target.value as ResumeTrack)
                  }
                  className="border-input bg-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm focus-visible:ring-1 focus-visible:outline-none"
                >
                  {RESUME_TRACKS.map((track) => (
                    <option key={track} value={track}>
                      {formatTrackLabel(track)}
                    </option>
                  ))}
                </select>

                <label
                  htmlFor="aiSummaryTailoring"
                  className="flex h-9 cursor-pointer items-center gap-2 text-sm"
                >
                  <input
                    id="aiSummaryTailoring"
                    type="checkbox"
                    checked={aiSummaryTailoring}
                    onChange={(e) => setAiSummaryTailoring(e.target.checked)}
                    className="accent-primary size-4 rounded"
                  />
                  <span>Tailor summary per job</span>
                </label>
              </div>
            </SettingRow>

            <SettingRow
              title="Headline & highlighted skills"
              description="Optional headline override and up to 15 skills featured at the top of your resume."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="customHeadline" className="text-xs">
                    Custom headline
                  </Label>
                  <Input
                    id="customHeadline"
                    maxLength={120}
                    placeholder="Leave blank for track default"
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="highlightedSkills" className="text-xs">
                    Highlighted skills
                  </Label>
                  <Input
                    id="highlightedSkills"
                    placeholder="e.g. Docker, Terraform, Kubernetes"
                    value={highlightedSkillsText}
                    onChange={(e) => setHighlightedSkillsText(e.target.value)}
                  />
                </div>
              </div>
            </SettingRow>

            <SettingRow
              title="AI tailoring instructions"
              description="Extra guidance passed to Gemini when scoring and writing your summary."
            >
              <textarea
                id="tailoringNote"
                rows={2}
                maxLength={400}
                placeholder='e.g. "Emphasize Docker & CI/CD automation, keep summary under 2 sentences."'
                value={tailoringNote}
                onChange={(e) => setTailoringNote(e.target.value)}
                className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-1 focus-visible:outline-none"
              />
            </SettingRow>

            <div className="flex flex-col gap-2 pt-6 sm:flex-row sm:items-center sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSavingResume}
                onClick={handleResetResumePreferences}
                className="text-muted-foreground w-full sm:w-auto"
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Reset tailoring
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingResume}
                className="w-full sm:w-auto"
              >
                {isSavingResume ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 3: CONNECTIONS (Telegram + Gemini BYOK + Owner Invites) */}
      {activeSection === "connections" && (
        <div className="divide-border/60 divide-y">
          <SettingRow
            title={
              <span className="inline-flex items-center gap-2">
                Telegram alerts
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                    isTelegramReady
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {isTelegramReady ? "Connected" : "Not linked"}
                </span>
              </span>
            }
            description="Get instant phone alerts and manage your search with /search, /filters, /resume, and /minscore."
          >
            {!initialSettings.telegramBotConfigured && (
              <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                Admin setup needed: add{" "}
                <code className="font-mono">TELEGRAM_BOT_TOKEN</code> to server
                environment variables.
              </p>
            )}

            <form
              onSubmit={handleSaveNotifications}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Input
                id="telegramChatId"
                inputMode="numeric"
                placeholder="Numeric Chat ID (e.g. 123456789)"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                className="flex-1"
              />
              <div className="flex gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingNotif}
                  className="flex-1 sm:flex-none"
                >
                  {isSavingNotif ? "Saving..." : "Save"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isTestingNotif || !savedChatId}
                  onClick={handleTestNotification}
                  className="flex-1 sm:flex-none"
                >
                  <Send className="mr-1.5 size-3.5" />
                  {isTestingNotif ? "Sending..." : "Test"}
                </Button>
              </div>
            </form>

            <label
              htmlFor="notifyOnEmpty"
              className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs"
            >
              <input
                id="notifyOnEmpty"
                type="checkbox"
                checked={notifyOnEmpty}
                disabled={isSavingEmptyNotif}
                onChange={(e) => handleToggleNotifyOnEmpty(e.target.checked)}
                className="accent-primary size-4 rounded"
              />
              <span className="text-muted-foreground">
                Notify me on Telegram even when a scheduled search finds 0 new
                matches
              </span>
            </label>

            <details
              open={!savedChatId}
              className="group border-border/70 rounded-lg border"
            >
              <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium select-none">
                <span>How to connect Telegram (30 seconds)</span>
                <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <ol className="text-muted-foreground border-border/70 list-decimal space-y-1.5 border-t py-2.5 pr-3 pl-7 text-xs leading-relaxed">
                <li>
                  Open{" "}
                  {initialSettings.telegramBotUsername ? (
                    <a
                      href={`https://t.me/${initialSettings.telegramBotUsername}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary inline-flex items-center gap-0.5 font-medium underline"
                    >
                      @{initialSettings.telegramBotUsername}
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    "your JobTrack Telegram bot"
                  )}{" "}
                  and tap <strong className="text-foreground">Start</strong>.
                </li>
                <li>
                  Send <code className="bg-muted rounded px-1 font-mono">/id</code>{" "}
                  (or open{" "}
                  <a
                    href="https://t.me/userinfobot"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary inline-flex items-center gap-0.5 font-medium underline"
                  >
                    @userinfobot
                    <ExternalLink className="size-3" />
                  </a>
                  ) to get your numeric Chat ID.
                </li>
                <li>Paste it above, click Save, then Test.</li>
              </ol>
            </details>
          </SettingRow>

          <SettingRow
            title={
              <span className="inline-flex items-center gap-2">
                Gemini API key
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                    hasGeminiApiKey
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : isGeminiReady
                        ? "bg-blue-500/12 text-blue-700 dark:text-blue-300"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {hasGeminiApiKey
                    ? geminiApiKeyMasked
                    : isGeminiReady
                      ? "Owner key"
                      : "Required"}
                </span>
              </span>
            }
            description="Bring your own free Google AI Studio key. Encrypted at rest with AES-256-GCM."
          >
            <form
              onSubmit={handleSaveGeminiKey}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Input
                type="password"
                placeholder={
                  hasGeminiApiKey
                    ? "Paste a new key to replace existing"
                    : "Paste your Google AI Studio API key"
                }
                value={geminiApiKeyInput}
                onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                disabled={isSavingGemini}
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="submit"
                size="sm"
                disabled={isSavingGemini}
                className="w-full sm:w-auto"
              >
                {isSavingGemini ? "Saving..." : "Save key"}
              </Button>
              {hasGeminiApiKey && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSavingGemini}
                  onClick={handleRemoveGeminiKey}
                  className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                >
                  <Trash2 className="mr-1 size-3.5" />
                  Remove
                </Button>
              )}
            </form>

            <label
              htmlFor="notifyOnEmpty"
              className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs"
            >
              <input
                id="notifyOnEmpty"
                type="checkbox"
                checked={notifyOnEmpty}
                disabled={isSavingEmptyNotif}
                onChange={(e) => handleToggleNotifyOnEmpty(e.target.checked)}
                className="accent-primary size-4 rounded"
              />
              <span className="text-muted-foreground">
                Notify me on Telegram even when a scheduled search finds 0 new
                matches
              </span>
            </label>

            <details
              open={!isGeminiReady}
              className="group border-border/70 rounded-lg border"
            >
              <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium select-none">
                <span>How to get a free Gemini API key (30 seconds)</span>
                <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <ol className="text-muted-foreground border-border/70 list-decimal space-y-1 border-t py-2.5 pr-3 pl-7 text-xs leading-relaxed">
                <li>
                  Open{" "}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary inline-flex items-center gap-0.5 font-medium underline"
                  >
                    Google AI Studio
                    <ExternalLink className="size-3" />
                  </a>{" "}
                  and sign in with Google.
                </li>
                <li>
                  Click <strong className="text-foreground">Create API key</strong>{" "}
                  (free tier — no credit card required).
                </li>
                <li>Paste it above and click Save key.</li>
              </ol>
            </details>
          </SettingRow>

          {initialSettings.isOwner && (
            <SettingRow
              title={
                <span className="inline-flex items-center gap-2">
                  Invite friends
                  <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-medium">
                    Owner
                  </span>
                </span>
              }
              description="Share pre-filled invite links so friends can sign up and connect their own Gemini key & Telegram."
            >
              {initialSettings.inviteCodes.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  Signups are open. Add{" "}
                  <code className="bg-muted rounded px-1 font-mono">
                    INVITE_CODES
                  </code>{" "}
                  in Vercel Environment Variables to gate signups.
                </p>
              ) : (
                <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
                  {initialSettings.inviteCodes.map((code) => {
                    const inviteUrl = `${initialSettings.appUrl}/register?invite=${encodeURIComponent(code)}`;
                    const botMention = initialSettings.telegramBotUsername
                      ? `@${initialSettings.telegramBotUsername}`
                      : "the JobTrack Telegram bot";
                    const inviteMessage = [
                      `Hey! You're invited to JobTrack (AI job discovery + tailored PDF resumes + Telegram alerts):`,
                      inviteUrl,
                      "",
                      "Quick 2-minute setup after signing up (on /settings):",
                      `1. Connect Telegram: open ${botMention}, tap Start, copy your numeric Chat ID, and save it.`,
                      "2. Get a free Gemini API key at https://aistudio.google.com/apikey and save it.",
                      "3. Upload your resume PDF (auto-parsed by AI) and customize your search criteria.",
                      "4. Use /filters, /minscore, and /resume in Telegram anytime!",
                    ].join("\n");

                    return (
                      <div
                        key={code}
                        className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <code className="text-xs font-semibold">{code}</code>
                          <p className="text-muted-foreground truncate font-mono text-[11px]">
                            {inviteUrl}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleCopyText(
                                `link:${code}`,
                                inviteUrl,
                                "Invite link",
                              )
                            }
                          >
                            {copiedInvite === `link:${code}` ? (
                              <Check className="mr-1 size-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="mr-1 size-3.5" />
                            )}
                            Link
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              handleCopyText(
                                `msg:${code}`,
                                inviteMessage,
                                "Invite message",
                              )
                            }
                          >
                            {copiedInvite === `msg:${code}` ? (
                              <Check className="mr-1 size-3.5 text-emerald-600" />
                            ) : (
                              <Send className="mr-1 size-3.5" />
                            )}
                            Message
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SettingRow>
          )}
        </div>
      )}

      {/* SECTION 4: DEVELOPER API */}
      {activeSection === "api" && (
        <div className="divide-border/60 divide-y">
          <SettingRow
            title="Personal API keys"
            description="Use a Bearer token in local scripts, Antigravity, or custom automations."
          >
            <form
              onSubmit={handleCreateKey}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Input
                placeholder="Key name (e.g. Local CLI, Antigravity, n8n)"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                disabled={isCreatingKey}
                className="flex-1"
              />
              <Button type="submit" size="sm" disabled={isCreatingKey}>
                <Plus className="mr-1 size-3.5" />
                {isCreatingKey ? "Generating..." : "Generate key"}
              </Button>
            </form>

            {newlyCreatedKey && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Save this key now — it won&apos;t be displayed again:
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <code className="bg-background border-border flex-1 overflow-x-auto rounded border px-2.5 py-1.5 font-mono text-xs">
                    {newlyCreatedKey}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyKey}
                  >
                    {copiedKey ? (
                      <>
                        <Check className="mr-1 size-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="mr-1 size-3.5" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {apiKeys.length === 0 ? (
              <p className="text-muted-foreground text-xs">
                No active API keys yet.
              </p>
            ) : (
              <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
                {apiKeys.map((key) => (
                  <div
                    key={key.id}
                    className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{key.name}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        <code className="font-mono text-[11px]">
                          {key.keyPrefix}••••••••
                        </code>
                        <span className="mx-1.5">•</span>
                        Created {formatDate(key.createdAt)}
                        <span className="mx-1.5">•</span>
                        Last used: {formatDate(key.lastUsedAt)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={revokingId === key.id}
                      onClick={() => handleRevokeKey(key.id)}
                      className="self-start text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 sm:self-center dark:text-rose-400"
                    >
                      <Trash2 className="mr-1 size-3.5" />
                      {revokingId === key.id ? "Revoking..." : "Revoke"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </SettingRow>

          <SettingRow
            title="REST API endpoints"
            description="Authenticate with Authorization: Bearer <your-key>."
          >
            <div className="text-muted-foreground flex flex-wrap gap-1.5 font-mono text-xs">
              {[
                "/api/v1/applications",
                "/api/v1/contacts",
                "/api/v1/agent-config",
                "/api/v1/notify",
              ].map((ep) => (
                <code
                  key={ep}
                  className="bg-muted text-foreground rounded-md px-2 py-1"
                >
                  {ep}
                </code>
              ))}
            </div>
          </SettingRow>
        </div>
      )}
    </div>
  );
}
