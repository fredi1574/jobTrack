"use client";

import {
  createApiKey,
  revokeApiKey,
  sendTestNotification,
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
  formatTrackLabel,
  RESUME_TRACKS,
  type ResumePreferences,
  type ResumeTrack,
} from "@/lib/resume-preferences";
import {
  Bell,
  Bot,
  Check,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  Plus,
  RotateCcw,
  Send,
  Trash2,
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

  const [isCreatingKey, startCreateKey] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isSavingNotif, startSaveNotif] = useTransition();
  const [isTestingNotif, startTestNotif] = useTransition();
  const [isSavingResume, startSaveResume] = useTransition();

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

  const handleSaveResumePreferences = (e: React.FormEvent) => {
    e.preventDefault();
    const skills = highlightedSkillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    startSaveResume(async () => {
      const res = await updateResumePreferences({
        preferredTrack,
        aiSummaryTailoring,
        customHeadline: customHeadline.trim() || null,
        highlightedSkills: skills,
        tailoringNote: tailoringNote.trim() || null,
      });
      if (res.success && res.resumePreferences) {
        setHighlightedSkillsText(
          res.resumePreferences.highlightedSkills.join(", "),
        );
        toast.success("Resume preferences saved (synced with Telegram /resume).");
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
      });
      if (res.success) {
        setPreferredTrack("auto");
        setAiSummaryTailoring(true);
        setCustomHeadline("");
        setHighlightedSkillsText("");
        setTailoringNote("");
        toast.success("Resume preferences reset to defaults.");
      } else {
        toast.error(res.error || "Failed to reset resume preferences.");
      }
    });
  };

  return (
    <div className="container mx-auto max-w-4xl space-y-6 p-4 md:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          Settings & Agent API
        </h1>
        <p className="text-muted-foreground mt-0.5 text-sm">
          Generate personal API keys and configure phone push notifications for
          your JobTrack agent.
        </p>
      </div>

      {/* API Keys Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="text-primary size-5" />
            Agent API Keys
          </CardTitle>
          <CardDescription>
            Use a Bearer token in your GitHub Actions or local Antigravity agent
            to read and log applications into your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleCreateKey}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              placeholder="Key name (e.g. GitHub Actions, Antigravity Local)"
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
                Save this API key now — for security, it will never be displayed
                again:
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="bg-background border-border flex-1 overflow-x-auto rounded-md border px-2.5 py-1.5 font-mono text-xs">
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
              No API keys yet. Generate one above to connect your agent.
            </p>
          ) : (
            <div className="border-border divide-border divide-y rounded-lg border">
              {apiKeys.map((key) => (
                <div
                  key={key.id}
                  className="flex flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{key.name}</p>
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

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" disabled={isSavingNotif}>
                {isSavingNotif ? "Saving..." : "Save Telegram Settings"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isTestingNotif || !savedChatId}
                onClick={handleTestNotification}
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

      {/* Resume Tailoring Preferences Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="text-primary size-5" />
            Resume Tailoring Preferences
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
                  className="border-input bg-background ring-offset-background focus-visible:ring-ring flex h-9 w-full rounded-md border px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:outline-none"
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
                className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex w-full rounded-md border px-3 py-2 text-sm shadow-xs focus-visible:ring-1 focus-visible:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" disabled={isSavingResume}>
                {isSavingResume ? "Saving..." : "Save Resume Preferences"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingResume}
                onClick={handleResetResumePreferences}
              >
                <RotateCcw className="size-3.5" />
                Reset Defaults
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Quick Start Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Bot className="text-primary size-5" />
            Connecting Your Agent
          </CardTitle>
          <CardDescription>
            How any JobTrack user connects a GitHub Actions or local Antigravity
            agent to their account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ol className="text-muted-foreground list-inside list-decimal space-y-1.5">
            <li>Generate a personal API key above and copy it.</li>
            <li>
              Save your Telegram Chat ID and click{" "}
              <strong className="text-foreground">Send Test Message</strong>.
            </li>
            <li>
              Pass{" "}
              <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                Authorization: Bearer &lt;your-key&gt;
              </code>{" "}
              to{" "}
              <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                /api/v1/applications
              </code>{" "}
              and{" "}
              <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-xs">
                /api/v1/notify
              </code>
              .
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
