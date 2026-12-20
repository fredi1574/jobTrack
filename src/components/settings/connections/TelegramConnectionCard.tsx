"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ChevronDown, ExternalLink, Send, Unlink } from "lucide-react";
import { SettingRow } from "../SettingRow";

interface TelegramConnectionCardProps {
  isTelegramReady: boolean;
  telegramBotConfigured: boolean;
  telegramBotUsername: string;
  savedChatId: string;
  notifyOnEmpty: boolean;
  pendingDeepLink: string | null;
  isLinkingTelegram: boolean;
  isTestingNotif: boolean;
  isDisconnectingTelegram: boolean;
  isSavingEmptyNotif: boolean;
  onOneClickLink: () => void;
  onTestNotification: () => void;
  onDisconnect: () => void;
  onToggleNotifyOnEmpty: (next: boolean) => void;
}

export function TelegramConnectionCard({
  isTelegramReady,
  telegramBotConfigured,
  telegramBotUsername,
  savedChatId,
  notifyOnEmpty,
  pendingDeepLink,
  isLinkingTelegram,
  isTestingNotif,
  isDisconnectingTelegram,
  isSavingEmptyNotif,
  onOneClickLink,
  onTestNotification,
  onDisconnect,
  onToggleNotifyOnEmpty,
}: TelegramConnectionCardProps) {
  return (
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
              onClick={onOneClickLink}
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
                  onClick={onTestNotification}
                >
                  <Send className="mr-1.5 size-3.5" />
                  {isTestingNotif ? "Sending..." : "Test"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isDisconnectingTelegram}
                  onClick={onDisconnect}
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
              <Button
                type="button"
                size="sm"
                variant="default"
                asChild
                className="h-7 text-xs"
              >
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
            Opens @{telegramBotUsername} with a verified 15-minute link token so
            only your Telegram account can control your JobTrack alerts.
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
          checked={notifyOnEmpty}
          disabled={isSavingEmptyNotif}
          onChange={(e) => onToggleNotifyOnEmpty(e.target.checked)}
          className="accent-primary size-4 rounded"
        />
        <span className="text-muted-foreground">
          Notify me on Telegram even when a scheduled search finds 0 new matches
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
            Click{" "}
            <strong className="text-foreground">
              Connect Telegram in 1 Click
            </strong>{" "}
            above to generate a secure 15-minute link.
          </li>
          <li>
            Tap <strong className="text-foreground">Start</strong> in{" "}
            {telegramBotUsername
              ? `@${telegramBotUsername}`
              : "your JobTrack Telegram bot"}{" "}
            to verify ownership of your Telegram chat.
          </li>
          <li>
            Refresh this page and click{" "}
            <strong className="text-foreground">Test</strong> to confirm
            delivery.
          </li>
        </ol>
      </details>
    </SettingRow>
  );
}
