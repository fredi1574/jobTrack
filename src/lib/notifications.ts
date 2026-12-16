import "server-only";

import { detectSupportedAts } from "@/lib/ats";
import { prisma } from "@/lib/prisma";

export interface TelegramInlineButton {
  text: string;
  url?: string;
  callback_data?: string;
}

export interface NotificationPayload {
  title: string;
  message: string;
  url?: string | null;
  inlineButtons?: TelegramInlineButton[][];
}

export interface NotificationResult {
  sent: boolean;
  channels: string[];
  errors: string[];
}

export function buildJobAlertButtons(params: {
  applicationId: string;
  jobUrl?: string | null;
  resumeUrl?: string | null;
}): TelegramInlineButton[][] {
  const rows: TelegramInlineButton[][] = [];

  const linkRow: TelegramInlineButton[] = [];
  if (params.jobUrl) {
    linkRow.push({ text: "🔗 Open Job", url: params.jobUrl });
  }
  if (params.resumeUrl) {
    linkRow.push({ text: "📄 Tailored CV", url: params.resumeUrl });
  }
  if (linkRow.length > 0) {
    rows.push(linkRow);
  }

  if (detectSupportedAts(params.jobUrl)) {
    rows.push([
      {
        text: "🤖 Auto-Apply with Tailored CV",
        callback_data: `autoapply:${params.applicationId}`,
      },
    ]);
  }

  rows.push([
    {
      text: "✅ Mark Applied",
      callback_data: `apply:${params.applicationId}`,
    },
    {
      text: "📌 Save for Later",
      callback_data: `save:${params.applicationId}`,
    },
    {
      text: "❌ Skip",
      callback_data: `skip:${params.applicationId}`,
    },
  ]);

  return rows;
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

      const body: Record<string, unknown> = {
        chat_id: telegramChatId,
        text: textLines.join("\n"),
        parse_mode: "Markdown",
        disable_web_page_preview: Boolean(payload.inlineButtons?.length),
      };

      if (payload.inlineButtons && payload.inlineButtons.length > 0) {
        body.reply_markup = { inline_keyboard: payload.inlineButtons };
      }

      const res = await fetch(
        `https://api.telegram.org/bot${telegramToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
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

export async function sendTelegramDirectMessage(
  chatId: string | number,
  text: string,
  inlineButtons?: TelegramInlineButton[][],
): Promise<boolean> {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!telegramToken) return false;

  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "Markdown",
    disable_web_page_preview: true,
  };
  if (inlineButtons && inlineButtons.length > 0) {
    body.reply_markup = { inline_keyboard: inlineButtons };
  }

  const res = await fetch(
    `https://api.telegram.org/bot${telegramToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  return res.ok;
}

export async function answerTelegramCallbackQuery(
  callbackQueryId: string,
  text: string,
  showAlert = false,
): Promise<void> {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!telegramToken) return;

  await fetch(
    `https://api.telegram.org/bot${telegramToken}/answerCallbackQuery`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text,
        show_alert: showAlert,
      }),
    },
  );
}

export async function editTelegramMessage(
  chatId: string | number,
  messageId: number,
  text: string,
  inlineButtons?: TelegramInlineButton[][],
): Promise<void> {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!telegramToken) return;

  const body: Record<string, unknown> = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "Markdown",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: inlineButtons ?? [] },
  };

  await fetch(
    `https://api.telegram.org/bot${telegramToken}/editMessageText`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

export function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([_*`\[])/g, "\\$1");
}
