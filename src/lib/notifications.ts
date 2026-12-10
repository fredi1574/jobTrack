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

/**
 * Sends a Telegram push notification for a specific user using:
 * - Shared `TELEGRAM_BOT_TOKEN` on the server
 * - Per-user `User.telegramChatId` saved on /settings
 *
 * Falls back to env `TELEGRAM_CHAT_ID` only if `userId` matches
 * `JOBTRACK_AGENT_USER_ID` (strict tenant isolation).
 */
export async function sendPhoneNotification(
  payload: NotificationPayload,
  userId?: string,
): Promise<NotificationResult> {
  const channels: string[] = [];
  const errors: string[] = [];

  let telegramChatId: string | null = null;

  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { telegramChatId: true },
    });
    telegramChatId = user?.telegramChatId?.trim() || null;

    // Allow env fallback ONLY for the configured owner user
    const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
    if (ownerId && userId === ownerId && !telegramChatId) {
      telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim() || null;
    }
  } else {
    telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim() || null;
  }

  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();

  if (telegramToken && telegramChatId) {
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
  }

  return {
    sent: channels.length > 0,
    channels,
    errors,
  };
}

function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([_*`\[])/g, "\\$1");
}
