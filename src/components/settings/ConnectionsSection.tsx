"use client";

import {
  clearGeminiApiKey,
  disconnectTelegram,
  generateTelegramLinkToken,
  sendTestNotification,
  updateGeminiApiKey,
  updateResumePreferences,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ResumePreferences } from "@/lib/resume-preferences";
import { cn } from "@/lib/utils";
import { Check, ChevronDown, Copy, ExternalLink, Send, Trash2, Unlink } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingRow } from "./SettingRow";

interface ConnectionsSectionProps {
  preferences: ResumePreferences;
  savedChatId: string;
  telegramBotConfigured: boolean;
  telegramBotUsername: string;
  hasGeminiApiKey: boolean;
  geminiApiKeyMasked: string;
  isOwner: boolean;
  isOwnerFallbackEligible: boolean;
  inviteCodes: string[];
  appUrl: string;
  onChatIdSaved: (chatId: string) => void;
  onGeminiKeyChanged: (hasKey: boolean, masked: string) => void;
  onPreferencesUpdated: (next: ResumePreferences) => void;
}

export function ConnectionsSection({
  preferences,
  savedChatId,
  telegramBotConfigured,
  telegramBotUsername,
  hasGeminiApiKey,
  geminiApiKeyMasked,
  isOwner,
  isOwnerFallbackEligible,
  inviteCodes,
  appUrl,
  onChatIdSaved,
  onGeminiKeyChanged,
  onPreferencesUpdated,
}: ConnectionsSectionProps) {
  const [pendingDeepLink, setPendingDeepLink] = useState<string | null>(null);
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);

  const [isDisconnectingTelegram, startDisconnectTelegram] = useTransition();
  const [isLinkingTelegram, startLinkTelegram] = useTransition();
  const [isTestingNotif, startTestNotif] = useTransition();
  const [isSavingEmptyNotif, startSaveEmptyNotif] = useTransition();
  const [isSavingGemini, startSaveGemini] = useTransition();

  const isTelegramReady = Boolean(telegramBotConfigured && savedChatId);
  const isGeminiReady = Boolean(hasGeminiApiKey || isOwnerFallbackEligible);

  const handleDisconnectTelegram = () => {
    startDisconnectTelegram(async () => {
      const res = await disconnectTelegram();
      if (res.success) {
        setPendingDeepLink(null);
        onChatIdSaved("");
        toast.success("Telegram disconnected.");
      } else {
        toast.error(res.error || "Failed to disconnect Telegram.");
      }
    });
  };

  const handleOneClickTelegramLink = () => {
    startLinkTelegram(async () => {
      const res = await generateTelegramLinkToken();
      if (res.success && res.deepLink) {
        setPendingDeepLink(res.deepLink);
        const popup = window.open(
          res.deepLink,
          "_blank",
          "noopener,noreferrer",
        );
        if (popup) {
          toast.success(
            "Telegram opened! Tap Start in the bot, then refresh this page to see it connected.",
          );
        } else {
          toast.info(
            'Your browser blocked the popup — click "Open Telegram Link" below to finish connecting.',
          );
        }
      } else {
        toast.error(res.error || "Could not create Telegram link.");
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

  const handleToggleNotifyOnEmpty = (next: boolean) => {
    onPreferencesUpdated({ ...preferences, notifyOnEmpty: next });
    startSaveEmptyNotif(async () => {
      const res = await updateResumePreferences({
        ...preferences,
        notifyOnEmpty: next,
      });
      if (res.success && res.resumePreferences) {
        onPreferencesUpdated(res.resumePreferences);
        toast.success(
          next
            ? "You'll be notified on Telegram even when scheduled searches find 0 new matches."
            : "Empty scheduled search summaries muted.",
        );
      } else {
        onPreferencesUpdated({ ...preferences, notifyOnEmpty: !next });
        toast.error(res.error || "Failed to update notification preference.");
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
        onGeminiKeyChanged(true, res.masked);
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
        onGeminiKeyChanged(false, "");
        toast.success("Gemini API key removed.");
      } else {
        toast.error(res.error || "Failed to remove Gemini API key.");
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

  return (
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
        {!telegramBotConfigured && (
          <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            Admin setup needed: add{" "}
            <code className="font-mono">TELEGRAM_BOT_TOKEN</code> to server
            environment variables.
          </p>
        )}

        {telegramBotConfigured && telegramBotUsername ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={isTelegramReady ? "outline" : "default"}
                disabled={isLinkingTelegram}
                onClick={handleOneClickTelegramLink}
              >
                <ExternalLink className="mr-1.5 size-3.5" />
                {isLinkingTelegram
                  ? "Generating link..."
                  : isTelegramReady
                    ? "Reconnect in 1 Click"
                    : "Connect Telegram in 1 Click"}
              </Button>
              {savedChatId && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isTestingNotif}
                    onClick={handleTestNotification}
                  >
                    <Send className="mr-1.5 size-3.5" />
                    {isTestingNotif ? "Sending..." : "Test"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isDisconnectingTelegram}
                    onClick={handleDisconnectTelegram}
                    className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                  >
                    <Unlink className="mr-1.5 size-3.5" />
                    {isDisconnectingTelegram ? "Disconnecting..." : "Disconnect"}
                  </Button>
                </>
              )}
            </div>

            {pendingDeepLink && (
              <div className="border-primary/30 bg-primary/5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Link expires in 15 minutes. Tap Start in Telegram, then refresh.
                </span>
                <Button type="button" size="sm" variant="default" asChild className="h-7 text-xs">
                  <a
                    href={pendingDeepLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="mr-1 size-3" />
                    Open Telegram Link
                  </a>
                </Button>
              </div>
            )}

            {savedChatId && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Verified Chat ID:</span>
                <Input
                  id="telegramChatId"
                  aria-label="Verified Telegram Chat ID"
                  value={savedChatId}
                  readOnly
                  className="bg-muted/50 h-8 max-w-[200px] font-mono text-xs"
                />
              </div>
            )}

            <p className="text-muted-foreground text-xs">
              Opens @{telegramBotUsername} with a verified 15-minute link token so only your Telegram account can control your JobTrack alerts.
            </p>
          </div>
        ) : (
          telegramBotConfigured && (
            <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              Admin setup needed: add{" "}
              <code className="font-mono">TELEGRAM_BOT_USERNAME</code> to server
              environment variables to enable verified Telegram linking.
            </p>
          )
        )}

        <label
          htmlFor="notifyOnEmpty"
          className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs"
        >
          <input
            id="notifyOnEmpty"
            type="checkbox"
            checked={preferences.notifyOnEmpty}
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
            <span>How to connect Telegram (15 seconds)</span>
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <ol className="text-muted-foreground border-border/70 list-decimal space-y-1.5 border-t py-2.5 pr-3 pl-7 text-xs leading-relaxed">
            <li>
              Click <strong className="text-foreground">Connect Telegram in 1 Click</strong> above to generate a secure 15-minute link.
            </li>
            <li>
              Tap <strong className="text-foreground">Start</strong> in{" "}
              {telegramBotUsername ? `@${telegramBotUsername}` : "your JobTrack Telegram bot"} to verify ownership of your Telegram chat.
            </li>
            <li>Refresh this page and click <strong className="text-foreground">Test</strong> to confirm delivery.</li>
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
            aria-label="Google Gemini API key"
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

      {isOwner && (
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
          {inviteCodes.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              Signups are open. Add{" "}
              <code className="bg-muted rounded px-1 font-mono">
                INVITE_CODES
              </code>{" "}
              in Vercel Environment Variables to gate signups.
            </p>
          ) : (
            <div className="divide-border/60 border-border/70 divide-y rounded-lg border">
              {inviteCodes.map((code) => {
                const inviteUrl = `${appUrl}/register?invite=${encodeURIComponent(code)}`;
                const botMention = telegramBotUsername
                  ? `@${telegramBotUsername}`
                  : "the JobTrack Telegram bot";
                const inviteMessage = [
                  `Hey! You're invited to JobTrack (AI job discovery + tailored PDF resumes + Telegram alerts):`,
                  inviteUrl,
                  "",
                  "Quick 2-minute setup after signing up (on /settings):",
                  `1. Connect Telegram: click "Connect Telegram in 1 Click" on /settings and tap Start in ${botMention}.`,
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
  );
}
