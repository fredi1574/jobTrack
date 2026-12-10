import "server-only";

import { prisma } from "@/lib/prisma";

export interface NotificationPayload {
  title: string;
  message: string;
  url?: string | null;
}

export interface NotificationResult {
  sent: boolean;
  channels: string[];
  errors: string[];
}

export function isSafeNtfyUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return false;
    }
    return parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

/**
 * Sends a phone push notification for a specific user via their configured channels:
 * - Telegram Bot (shared `TELEGRAM_BOT_TOKEN` + per-user `User.telegramChatId`)
 * - ntfy (`User.ntfyTopicUrl`, e.g. `https://ntfy.sh/my-secret-topic`)
 *
 * Falls back to env `TELEGRAM_CHAT_ID` / `NTFY_TOPIC_URL` only if `userId` matches
 * `JOBTRACK_AGENT_USER_ID` (strict tenant isolation).
 */
export async function sendPhoneNotification(
  payload: NotificationPayload,
  userId?: string,
): Promise<NotificationResult> {
  const channels: string[] = [];
  const errors: string[] = [];

  let telegramChatId: string | null = null;
  let ntfyUrl: string | null = null;

  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true, ntfyTopicUrl: true },
    });
    telegramChatId = user?.telegramChatId?.trim() || null;
    ntfyUrl = user?.ntfyTopicUrl?.trim() || null;

    // Allow env fallback ONLY for the configured owner user
    const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
    if (ownerId && userId === ownerId) {
      if (!telegramChatId) {
        telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim() || null;
      }
      if (!ntfyUrl) {
        ntfyUrl = process.env.NTFY_TOPIC_URL?.trim() || null;
      }
    }
  } else {
    telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim() || null;
    ntfyUrl = process.env.NTFY_TOPIC_URL?.trim() || null;
  }

  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tasks: Promise<void>[] = [];

  if (telegramToken && telegramChatId) {
    tasks.push(
      (async () => {
        try {
          const textLines = [
            `*${escapeTelegramMarkdown(payload.title)}*`,
            escapeTelegramMarkdown(payload.message),
          ];
          if (payload.url) {
            textLines.push(`\n${payload.url}`);
          }

          const res = await fetch(
            `https://api.telegram.org/bot${telegramToken}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: telegramChatId,
                text: textLines.join("\n"),
                parse_mode: "Markdown",
                disable_web_page_preview: false,
              }),
            },
          );

          if (!res.ok) {
            const errBody = await res.text();
            errors.push(`Telegram error (${res.status}): ${errBody}`);
          } else {
            channels.push("telegram");
          }
        } catch (err) {
          errors.push(
            `Telegram request failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      })(),
    );
  }

  if (ntfyUrl && isSafeNtfyUrl(ntfyUrl)) {
    tasks.push(
      (async () => {
        try {
          const headers: Record<string, string> = {
            Title: payload.title,
          };
          if (payload.url) {
            headers.Click = payload.url;
          }

          const res = await fetch(ntfyUrl, {
            method: "POST",
            headers,
            body: payload.message,
          });

          if (!res.ok) {
            const errBody = await res.text();
            errors.push(`ntfy error (${res.status}): ${errBody}`);
          } else {
            channels.push("ntfy");
          }
        } catch (err) {
          errors.push(
            `ntfy request failed: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      })(),
    );
  }

  await Promise.all(tasks);

  return {
    sent: channels.length > 0,
    channels,
    errors,
  };
}

function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([_*`\[])/g, "\\$1");
}
