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
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Bell,
  Bot,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  KeyRound,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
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
}

function formatDate(value: Date | string | null): string {
  if (!value) return "Never";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Never";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export default function SettingsClient({
  initialSettings,
}: SettingsClientProps) {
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
  const [isSavingGemini, startSaveGemini] = useTransition();
  const [isSavingMasterResume, startSaveMasterResume] = useTransition();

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
    const parsedScore = Number(agentMinFitScore);
    if (
      agentMinFitScore.trim() === "" ||
      !Number.isInteger(parsedScore) ||
      parsedScore < 0 ||
      parsedScore > 100
    ) {
      toast.error("Minimum AI fit score must be a whole number between 0 and 100.");
      return;
    }

    startSaveNotif(async () => {
      const res = await updateNotificationSettings({
        telegramChatId,
        agentMinFitScore: parsedScore,
      });
      if (res.success) {
        setSavedChatId(telegramChatId.trim());
        toast.success("Telegram & agent settings saved.");
      } else {
        toast.error(res.error || "Failed to save settings.");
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

  const handleSaveResumePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    const parseCsv = (val: string) =>
      val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    startSaveResume(async () => {
      const res = await updateResumePreferences({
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
      });
      if (res.success && res.resumePreferences) {
        setHighlightedSkillsText(
          res.resumePreferences.highlightedSkills.join(", "),
        );
        setTargetRolesText(res.resumePreferences.targetRoles.join(", "));
        setExcludeRolesText(res.resumePreferences.excludeRoles.join(", "));
        setTargetLocationsText(
          res.resumePreferences.targetLocations.join(", "),
        );
        setSeniorityLevels(res.resumePreferences.seniorityLevels);
        setWorkModes(res.resumePreferences.workModes);
        setEnableGeminiSearch(res.resumePreferences.enableGeminiSearch);
        toast.success(
          "Resume & search criteria saved (synced with Telegram /resume & /filters).",
        );
      } else {
        toast.error(res.error || "Failed to save resume preferences.");
      }
    });
  };

  const handleResetResumePreferences = () => {
    startSaveResume(async () => {
      const res = await updateResumePreferences({
        ...DEFAULT_RESUME_PREFERENCES,
        highlightedSkills: [],
        targetRoles: [],
        excludeRoles: [],
        targetLocations: [],
        seniorityLevels: [],
        workModes: [],
        enableGeminiSearch: false,
      });
      if (res.success) {
        setPreferredTrack("auto");
        setAiSummaryTailoring(true);
        setCustomHeadline("");
        setHighlightedSkillsText("");
        setTailoringNote("");
        setTargetRolesText("");
        setExcludeRolesText("");
        setTargetLocationsText("");
        setSeniorityLevels([]);
        setWorkModes([]);
        setEnableGeminiSearch(false);
        toast.success("Resume & search preferences reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset resume preferences.");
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

  return (
    <div className="container mx-auto max-w-4xl space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Settings
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Connect Telegram alerts, add your free Gemini API key, upload your
            resume, and customize AI job discovery.
          </p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <Button
            type="button"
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
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Search className="mr-2 size-4" />
            )}
            {isRunningSearch ? "Starting search..." : "Search Jobs Now"}
          </Button>
          {searchTriggeredAt ? (
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              Started at {searchTriggeredAt} — results arrive in 1–2 min
            </span>
          ) : !initialSettings.manualSearchConfigured ? (
            <span className="text-muted-foreground text-xs">
              Requires GITHUB_ACTIONS_TOKEN on server
            </span>
          ) : null}
        </div>
      </div>

      {/* Telegram Phone Notifications Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell className="text-primary size-5" />
              Telegram Phone Notifications
            </CardTitle>
            {initialSettings.telegramBotConfigured && savedChatId ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Connected
              </span>
            ) : !initialSettings.telegramBotConfigured ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                Server bot not configured
              </span>
            ) : null}
          </div>
          <CardDescription>
            Get instant Telegram alerts on your phone whenever your agent finds
            a matching job and prepares a tailored resume.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!initialSettings.telegramBotConfigured && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
              <strong>Admin setup needed:</strong> Add{" "}
              <code className="bg-background/70 rounded px-1 py-0.5 font-mono">
                TELEGRAM_BOT_TOKEN
              </code>{" "}
              (from{" "}
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                @BotFather
              </a>
              ) to your server environment variables before sending test
              messages.
            </div>
          )}

          {/* Step-by-step setup guide */}
          <div className="bg-muted/50 border-border space-y-2.5 rounded-lg border p-4 text-sm">
            <p className="font-medium">How to connect Telegram (30 seconds):</p>
            <ol className="text-muted-foreground list-decimal space-y-2 pl-5 text-xs leading-relaxed sm:text-sm">
              <li>
                <strong className="text-foreground">Start the bot:</strong>{" "}
                {initialSettings.telegramBotUsername ? (
                  <>
                    Open{" "}
                    <a
                      href={`https://t.me/${initialSettings.telegramBotUsername}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary inline-flex items-center gap-0.5 font-medium underline underline-offset-2"
                    >
                      @{initialSettings.telegramBotUsername}
                      <ExternalLink className="size-3" />
                    </a>{" "}
                    in Telegram and tap{" "}
                    <strong className="text-foreground">Start</strong>.
                  </>
                ) : (
                  <>
                    Open your JobTrack Telegram bot in Telegram and tap{" "}
                    <strong className="text-foreground">Start</strong> (or send{" "}
                    <code className="bg-background rounded px-1 py-0.5 font-mono text-xs">
                      /start
                    </code>
                    ). Telegram requires this once before a bot can message you.
                  </>
                )}
              </li>
              <li>
                <strong className="text-foreground">
                  Find your numeric Chat ID:
                </strong>{" "}
                Open{" "}
                <a
                  href="https://t.me/userinfobot"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary inline-flex items-center gap-0.5 font-medium underline underline-offset-2"
                >
                  @userinfobot
                  <ExternalLink className="size-3" />
                </a>{" "}
                on Telegram and tap{" "}
                <strong className="text-foreground">Start</strong> — it
                immediately replies with your{" "}
                <strong className="text-foreground">Id</strong> (a number like{" "}
                <code className="bg-background rounded px-1 py-0.5 font-mono text-xs">
                  123456789
                </code>
                ).
              </li>
              <li>
                <strong className="text-foreground">Save &amp; test:</strong>{" "}
                Paste that number below, click{" "}
                <strong className="text-foreground">
                  Save Telegram Settings
                </strong>
                , then click{" "}
                <strong className="text-foreground">Send Test Message</strong>.
              </li>
            </ol>
          </div>

          <form onSubmit={handleSaveNotifications} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="telegramChatId">Your Telegram Chat ID</Label>
              <Input
                id="telegramChatId"
                inputMode="numeric"
                placeholder="e.g. 123456789"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                Numbers only (do not enter your @username). Leave blank and save
                to disable Telegram alerts.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agentMinFitScore">
                Minimum AI Match Score (0–100)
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
                className="max-w-36"
              />
              <p className="text-muted-foreground text-xs">
                Only jobs scoring at or above this threshold will be saved and
                sent to Telegram. You can also change this anytime in Telegram
                with{" "}
                <code className="bg-muted rounded px-1 py-0.5 font-mono text-[11px]">
                  /minscore
                </code>
                .
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="submit"
                disabled={isSavingNotif}
                className="w-full sm:w-auto"
              >
                {isSavingNotif ? "Saving..." : "Save Telegram Settings"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isTestingNotif || !savedChatId}
                onClick={handleTestNotification}
                className="w-full sm:w-auto"
                title={
                  !savedChatId
                    ? "Save your Telegram Chat ID first"
                    : "Send a test message to your Telegram"
                }
              >
                <Send className="size-3.5" />
                {isTestingNotif ? "Sending..." : "Send Test Message"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Gemini API Key (BYOK) Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="text-primary size-5" />
              Your Gemini API Key (BYOK)
            </CardTitle>
            {hasGeminiApiKey ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Saved ({geminiApiKeyMasked})
              </span>
            ) : initialSettings.isOwnerFallbackEligible ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">
                Using server owner key
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                Required for AI agent
              </span>
            )}
          </div>
          <CardDescription>
            Each user brings their own free-tier Gemini API key so your job
            discovery runs independently. Keys are encrypted at rest with
            AES-256-GCM.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 border-border space-y-2 rounded-lg border p-4 text-sm">
            <p className="font-medium">
              How to get your free Gemini API key (30 seconds):
            </p>
            <ol className="text-muted-foreground list-decimal space-y-1.5 pl-5 text-xs leading-relaxed sm:text-sm">
              <li>
                Open{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary inline-flex items-center gap-0.5 font-medium underline underline-offset-2"
                >
                  Google AI Studio
                  <ExternalLink className="size-3" />
                </a>{" "}
                and sign in with your Google account.
              </li>
              <li>
                Click{" "}
                <strong className="text-foreground">Create API key</strong>{" "}
                (free tier — no credit card required).
              </li>
              <li>
                Copy the key, paste it below, and click{" "}
                <strong className="text-foreground">Save Gemini Key</strong>.
              </li>
            </ol>
          </div>
          <form
            onSubmit={handleSaveGeminiKey}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              type="password"
              placeholder={
                hasGeminiApiKey
                  ? "Paste a new Gemini API key to replace existing"
                  : "Paste your Google AI Studio API key"
              }
              value={geminiApiKeyInput}
              onChange={(e) => setGeminiApiKeyInput(e.target.value)}
              disabled={isSavingGemini}
              className="flex-1 font-mono text-base sm:text-xs"
            />
            <Button
              type="submit"
              disabled={isSavingGemini}
              className="w-full sm:w-auto"
            >
              {isSavingGemini ? "Saving..." : "Save Gemini Key"}
            </Button>
            {hasGeminiApiKey && (
              <Button
                type="button"
                variant="outline"
                disabled={isSavingGemini}
                onClick={handleRemoveGeminiKey}
                className="w-full text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 sm:w-auto dark:text-rose-400"
              >
                <Trash2 className="size-3.5" />
                Remove
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Master Resume (PDF Upload + JSON Editor) Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileUp className="text-primary size-5" />
              Master Resume (PDF Upload &amp; JSON)
            </CardTitle>
            {masterResumeText.trim() ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Ready for agent
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                Not uploaded yet
              </span>
            )}
          </div>
          <CardDescription>
            Upload your resume PDF to auto-extract it into structured JSON using
            your Gemini API key, then review or fine-tune it below.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="border-input bg-background hover:bg-accent hover:text-accent-foreground inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium shadow-xs transition-colors">
              <FileUp className="size-4" />
              {isParsingPdf
                ? "Parsing PDF with Gemini..."
                : "Upload PDF Resume"}
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                disabled={
                  isParsingPdf ||
                  (!hasGeminiApiKey && !initialSettings.isOwnerFallbackEligible)
                }
                onChange={handleUploadPdfResume}
              />
            </label>
            {!hasGeminiApiKey && !initialSettings.isOwnerFallbackEligible && (
              <span className="text-muted-foreground text-xs">
                Save your Gemini API key above first to enable PDF auto-parsing.
              </span>
            )}
          </div>

          <form onSubmit={handleSaveMasterResume} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="masterResumeJson">Master Resume JSON</Label>
              <textarea
                id="masterResumeJson"
                rows={10}
                placeholder='Upload a PDF above or paste your master-resume.json here (must include "contact.fullName")...'
                value={masterResumeText}
                onChange={(e) => setMasterResumeText(e.target.value)}
                className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 font-mono text-xs shadow-xs focus-visible:ring-1 focus-visible:outline-none"
              />
            </div>
            <Button
              type="submit"
              disabled={isSavingMasterResume}
              className="w-full sm:w-auto"
            >
              {isSavingMasterResume ? "Saving..." : "Save Master Resume JSON"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Resume Tailoring Preferences Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="text-primary size-5" />
            Resume Tailoring &amp; Job Filters (Optional)
          </CardTitle>
          <CardDescription>
            Customize how the discovery agent scores roles and tailors your PDF
            resume. Changes stay synced with Telegram{" "}
            <code className="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-xs">
              /resume
            </code>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveResumePreferences} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="preferredTrack">Preferred Resume Track</Label>
                <select
                  id="preferredTrack"
                  value={preferredTrack}
                  onChange={(e) =>
                    setPreferredTrack(e.target.value as ResumeTrack)
                  }
                  className="border-input bg-background ring-offset-background focus-visible:ring-ring flex h-10 w-full rounded-md border px-3 py-1 text-base shadow-xs focus-visible:ring-1 focus-visible:outline-none sm:h-9 sm:text-sm"
                >
                  {RESUME_TRACKS.map((track) => (
                    <option key={track} value={track}>
                      {formatTrackLabel(track)}
                    </option>
                  ))}
                </select>
                <p className="text-muted-foreground text-xs">
                  Auto lets Gemini choose the best track per job, or lock a
                  specific track.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="aiSummaryTailoring">AI Summary Tailoring</Label>
                <div className="flex h-9 items-center gap-2.5">
                  <input
                    id="aiSummaryTailoring"
                    type="checkbox"
                    checked={aiSummaryTailoring}
                    onChange={(e) => setAiSummaryTailoring(e.target.checked)}
                    className="accent-primary size-4 rounded"
                  />
                  <span className="text-sm">
                    {aiSummaryTailoring
                      ? "Enabled — tailor summary per job"
                      : "Disabled — use master-resume summary"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="customHeadline">
                Custom Headline Override (optional)
              </Label>
              <Input
                id="customHeadline"
                maxLength={120}
                placeholder="Leave blank to use default track headline"
                value={customHeadline}
                onChange={(e) => setCustomHeadline(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="highlightedSkills">
                Highlighted / Extra Skills (comma-separated, max 15)
              </Label>
              <Input
                id="highlightedSkills"
                placeholder="e.g. Docker, Terraform, GitHub Actions, Kubernetes"
                value={highlightedSkillsText}
                onChange={(e) => setHighlightedSkillsText(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                Featured at the top of your Technical Skills section and shared
                with Gemini when scoring roles.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tailoringNote">
                Custom AI Tailoring Instructions (optional)
              </Label>
              <textarea
                id="tailoringNote"
                rows={3}
                maxLength={400}
                placeholder='e.g. "Emphasize Docker & CI/CD automation, keep summary under 2 sentences."'
                value={tailoringNote}
                onChange={(e) => setTailoringNote(e.target.value)}
                className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-base shadow-xs focus-visible:ring-1 focus-visible:outline-none sm:text-sm"
              />
            </div>

            <div className="border-border space-y-4 border-t pt-4">
              <div>
                <p className="text-sm font-medium">
                  Job Search Criteria (synced with Telegram{" "}
                  <code className="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-xs">
                    /filters
                  </code>
                  )
                </p>
                <p className="text-muted-foreground text-xs">
                  Drives dynamic LinkedIn, Remotive, Israeli job boards, and
                  Gemini Web Search queries as well as ATS filtering and AI
                  scoring. Leave blank to use defaults.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Seniority / Experience Levels</Label>
                <div className="flex flex-wrap gap-2">
                  {SENIORITY_LEVELS.map((level) => {
                    const active = seniorityLevels.includes(level);
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => toggleSeniority(level)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        }`}
                      >
                        {formatSeniorityLabel(level)}
                      </button>
                    );
                  })}
                </div>
                <p className="text-muted-foreground text-xs">
                  Automatically excludes unselected seniority levels (e.g.
                  Senior/Staff or Intern) and guides dynamic queries &amp;
                  Gemini scoring. Leave none selected for default Junior.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Work Modes</Label>
                <div className="flex flex-wrap gap-2">
                  {WORK_MODES.map((mode) => {
                    const active = workModes.includes(mode);
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => toggleWorkMode(mode)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        }`}
                      >
                        {formatWorkModeLabel(mode)}
                      </button>
                    );
                  })}
                </div>
                <p className="text-muted-foreground text-xs">
                  Selecting Remote only strictly requires remote postings.
                  Remote roles automatically reject mismatched regions (e.g.
                  US-only). Leave none selected to allow all modes.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="targetRoles">
                    Target Role Keywords (comma-separated)
                  </Label>
                  <Input
                    id="targetRoles"
                    placeholder="e.g. devops, full stack, backend, python, react"
                    value={targetRolesText}
                    onChange={(e) => setTargetRolesText(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="excludeRoles">
                    Extra Excluded Role Keywords (comma-separated)
                  </Label>
                  <Input
                    id="excludeRoles"
                    placeholder="e.g. unpaid, sales, helpdesk, security clearance"
                    value={excludeRolesText}
                    onChange={(e) => setExcludeRolesText(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="targetLocations">
                  Target Locations (comma-separated — first location gets priority)
                </Label>
                <Input
                  id="targetLocations"
                  placeholder="e.g. Tel Aviv, Ramat Gan, Herzliya, Petah Tikva, Ra'anana, Israel"
                  value={targetLocationsText}
                  onChange={(e) => setTargetLocationsText(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="enableGeminiSearch">
                  Gemini Web Search Grounding (Broader Discovery)
                </Label>
                <div className="flex items-center gap-2.5">
                  <input
                    id="enableGeminiSearch"
                    type="checkbox"
                    checked={enableGeminiSearch}
                    onChange={(e) => setEnableGeminiSearch(e.target.checked)}
                    className="accent-primary size-4 rounded"
                  />
                  <span className="text-sm">
                    {enableGeminiSearch
                      ? "Enabled — run multi-query Google Search across Israeli boards & career pages using your Gemini key"
                      : "Disabled — use ATS boards, LinkedIn, Remotive & Israeli job boards only"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="submit"
                disabled={isSavingResume}
                className="w-full sm:w-auto"
              >
                {isSavingResume ? "Saving..." : "Save Resume Preferences"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingResume}
                onClick={handleResetResumePreferences}
                className="w-full sm:w-auto"
              >
                <RotateCcw className="size-3.5" />
                Reset Defaults
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Owner-Only Invite Friends Card */}
      {initialSettings.isOwner && (
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserPlus className="text-primary size-5" />
                Invite New Users (Owner Only)
              </CardTitle>
              <span className="bg-primary/10 text-primary inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium">
                Visible only to you
              </span>
            </div>
            <CardDescription>
              Share a pre-filled invite link with friends so they can sign up,
              add their own free Gemini key, upload their resume PDF, and
              receive automated Telegram job alerts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {initialSettings.inviteCodes.length === 0 ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                <strong>No invite codes configured yet.</strong> Signups are
                currently open to anyone. To require an invite code, add{" "}
                <code className="bg-background/70 rounded px-1 py-0.5 font-mono">
                  INVITE_CODES
                </code>{" "}
                (comma-separated, e.g.{" "}
                <code className="bg-background/70 rounded px-1 py-0.5 font-mono">
                  FRIENDS2026,VIP-BETA
                </code>
                ) in Vercel → Project Settings → Environment Variables and
                redeploy.
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-medium">Active Invite Links:</p>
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
                    "3. Upload your resume PDF (auto-parsed by AI) and optionally customize your target roles/locations.",
                    "4. Use /minscore and /resume in Telegram anytime to tweak match score & resume preferences!",
                  ].join("\n");

                  return (
                    <div
                      key={code}
                      className="border-border flex flex-col justify-between gap-2 rounded-lg border p-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">
                          Code:{" "}
                          <code className="bg-muted rounded px-1.5 py-0.5 font-mono">
                            {code}
                          </code>
                        </p>
                        <p className="text-muted-foreground mt-0.5 truncate font-mono text-[11px]">
                          {inviteUrl}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleCopyText(`link:${code}`, inviteUrl, "Invite link")
                          }
                        >
                          {copiedInvite === `link:${code}` ? (
                            <>
                              <Check className="size-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              Copy Link
                            </>
                          )}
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
                            <>
                              <Check className="size-3.5" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Send className="size-3.5" />
                              Copy Invite Message
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-muted/50 border-border space-y-1.5 rounded-lg border p-3.5 text-xs">
              <p className="font-medium">
                Checklist for multi-user agent runs (one-time owner setup):
              </p>
              <ol className="text-muted-foreground list-decimal space-y-1 pl-4">
                <li>
                  Set{" "}
                  <code className="bg-background rounded px-1 py-0.5 font-mono">
                    JOBTRACK_RUNNER_SECRET
                  </code>{" "}
                  to the same 64-char random hex string in both Vercel Env Vars
                  and GitHub Actions Secrets.
                </li>
                <li>
                  Upload or paste your own{" "}
                  <strong className="text-foreground">Master Resume</strong>{" "}
                  above so your account is included in multi-user runs.
                </li>
                <li>
                  To revoke or rotate invites, edit{" "}
                  <code className="bg-background rounded px-1 py-0.5 font-mono">
                    INVITE_CODES
                  </code>{" "}
                  in Vercel and redeploy.
                </li>
              </ol>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Advanced / Developer API (Collapsed by default) */}
      <details className="group border-border bg-card rounded-xl border shadow-xs">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 select-none sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <KeyRound className="text-muted-foreground size-4 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                Advanced / Developer API
              </p>
              <p className="text-muted-foreground text-xs">
                Optional personal API keys for external scripts, local CLI runs,
                or AI agents (not needed for normal use).
              </p>
            </div>
          </div>
          <ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="border-border space-y-5 border-t p-3.5 sm:space-y-6 sm:p-6">
          {/* API Keys Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <KeyRound className="text-primary size-5" />
                Agent API Keys
              </CardTitle>
              <CardDescription>
                Use a Bearer token in local scripts, Antigravity, or custom
                automations to read and log applications into your account.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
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
                <Button type="submit" disabled={isCreatingKey}>
                  <Plus className="size-4" />
                  {isCreatingKey ? "Generating..." : "Generate Key"}
                </Button>
              </form>

              {newlyCreatedKey && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Save this API key now — for security, it will never be
                    displayed again:
                  </p>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <code className="bg-background border-border flex-1 overflow-x-auto rounded-md border px-2.5 py-1.5 font-mono text-xs">
                      {newlyCreatedKey}
                    </code>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyKey}
                      className="w-full shrink-0 sm:w-auto"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="size-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {apiKeys.length === 0 ? (
                <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
                  No API keys yet. Generate one above if you want to connect an
                  external script or agent.
                </p>
              ) : (
                <div className="border-border divide-border divide-y rounded-lg border">
                  {apiKeys.map((key) => (
                    <div
                      key={key.id}
                      className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {key.name}
                        </p>
                        <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                          <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-[11px]">
                            {key.keyPrefix}••••••••
                          </code>
                          <span className="mx-2">•</span>
                          Created {formatDate(key.createdAt)}
                          <span className="mx-2">•</span>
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
                        <Trash2 className="size-3.5" />
                        {revokingId === key.id ? "Revoking..." : "Revoke"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Start Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Bot className="text-primary size-5" />
                Connecting External Agents
              </CardTitle>
              <CardDescription>
                How developers connect a local CLI or custom agent to the
                JobTrack REST API.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <ol className="text-muted-foreground list-inside list-decimal space-y-1.5">
                <li>Generate a personal API key above and copy it.</li>
                <li>
                  Pass{" "}
                  <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                    Authorization: Bearer &lt;your-key&gt;
                  </code>{" "}
                  to{" "}
                  <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                    /api/v1/applications
                  </code>
                  ,{" "}
                  <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                    /api/v1/contacts
                  </code>
                  ,{" "}
                  <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                    /api/v1/agent-config
                  </code>
                  , and{" "}
                  <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                    /api/v1/notify
                  </code>
                  .
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>
      </details>
    </div>
  );
}
