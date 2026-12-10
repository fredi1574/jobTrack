"use client";

import {
  createApiKey,
  revokeApiKey,
  sendTestNotification,
  updateNotificationSettings,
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
  Bell,
  Bot,
  Check,
  Copy,
  KeyRound,
  Plus,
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
    ntfyTopicUrl: string;
    telegramBotConfigured: boolean;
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
  const [ntfyTopicUrl, setNtfyTopicUrl] = useState(
    initialSettings.ntfyTopicUrl,
  );

  const [isCreatingKey, startCreateKey] = useTransition();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isSavingNotif, startSaveNotif] = useTransition();
  const [isTestingNotif, startTestNotif] = useTransition();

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
      const res = await updateNotificationSettings({
        telegramChatId,
        ntfyTopicUrl,
      });
      if (res.success) {
        toast.success("Notification settings saved.");
      } else {
        toast.error(res.error || "Failed to save settings.");
      }
    });
  };

  const handleTestNotification = () => {
    startTestNotif(async () => {
      const res = await sendTestNotification();
      if (res.success) {
        toast.success(
          `Test notification sent via ${res.channels?.join(", ") || "configured channel"}!`,
        );
      } else {
        toast.error(res.error || "Failed to send test notification.");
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

      {/* Phone Notifications Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Bell className="text-primary size-5" />
            Phone Notifications
          </CardTitle>
          <CardDescription>
            Receive instant push alerts on your phone whenever your agent queues
            new &ldquo;To Apply&rdquo; jobs or updates an application.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveNotifications} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="telegramChatId">Telegram Chat ID</Label>
              <Input
                id="telegramChatId"
                placeholder="e.g. 123456789"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                {initialSettings.telegramBotConfigured
                  ? "Send /start to this site's Telegram bot, then paste your numeric Chat ID here."
                  : "Telegram bot token is not yet configured on this server — you can use ntfy.sh below right away."}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ntfyTopicUrl">ntfy.sh Topic URL (Free Push App)</Label>
              <Input
                id="ntfyTopicUrl"
                type="url"
                placeholder="https://ntfy.sh/your-hard-to-guess-topic"
                value={ntfyTopicUrl}
                onChange={(e) => setNtfyTopicUrl(e.target.value)}
              />
              <p className="text-muted-foreground text-xs">
                Install the free <strong>ntfy</strong> app on iOS/Android,
                subscribe to a private hard-to-guess topic name, and paste its
                full <code>https://ntfy.sh/...</code> URL here.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button type="submit" disabled={isSavingNotif}>
                {isSavingNotif ? "Saving..." : "Save Notification Settings"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isTestingNotif}
                onClick={handleTestNotification}
              >
                <Send className="size-3.5" />
                {isTestingNotif ? "Sending..." : "Send Test Ping"}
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
              Configure your Telegram Chat ID or ntfy.sh Topic URL and click{" "}
              <strong className="text-foreground">Send Test Ping</strong>.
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
