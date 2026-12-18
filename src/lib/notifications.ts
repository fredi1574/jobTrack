import "server-only";

import { detectSupportedAts } from "@/lib/ats";
import { prisma } from "@/lib/prisma";
import { ensureUrlProtocol } from "@/lib/utils";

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

  const safeJobUrl = ensureUrlProtocol(params.jobUrl);
  const safeResumeUrl = ensureUrlProtocol(params.resumeUrl);

  const linkRow: TelegramInlineButton[] = [];
  if (safeJobUrl) {
    linkRow.push({ text: "🔗 Open Job", url: safeJobUrl });
  }
  if (safeResumeUrl) {
    linkRow.push({ text: "📄 Tailored CV", url: safeResumeUrl });
  }
  if (linkRow.length > 0) {
    rows.push(linkRow);
  }

  if (detectSupportedAts(safeJobUrl)) {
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
        `<b>${escapeTelegramHtml(payload.title)}</b>`,
        escapeTelegramHtml(payload.message),
      ];
      const safeUrl = ensureUrlProtocol(payload.url);
      if (safeUrl) {
        textLines.push(`\n<a href="${escapeTelegramHtml(safeUrl)}">${escapeTelegramHtml(safeUrl)}</a>`);
      }

      const body: Record<string, unknown> = {
        chat_id: telegramChatId,
        text: textLines.join("\n"),
        parse_mode: "HTML",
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
          signal: AbortSignal.timeout(10_000),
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
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (inlineButtons && inlineButtons.length > 0) {
    body.reply_markup = { inline_keyboard: inlineButtons };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${telegramToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) {
      console.error("Telegram sendMessage failed:", res.status, await res.text().catch(() => ""));
    }
    return res.ok;
  } catch (err) {
    console.error("Telegram sendMessage error:", err);
    return false;
  }
}

export async function answerTelegramCallbackQuery(
  callbackQueryId: string,
  text: string,
  showAlert = false,
): Promise<void> {
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!telegramToken) return;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${telegramToken}/answerCallbackQuery`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callback_query_id: callbackQueryId,
          text,
          show_alert: showAlert,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) {
      console.error("Telegram answerCallbackQuery failed:", res.status, await res.text().catch(() => ""));
    }
  } catch (err) {
    console.error("Telegram answerCallbackQuery error:", err);
  }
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
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: inlineButtons ?? [] },
  };

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${telegramToken}/editMessageText`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) {
      console.error("Telegram editMessageText failed:", res.status, await res.text().catch(() => ""));
    }
  } catch (err) {
    console.error("Telegram editMessageText error:", err);
  }
}

export function escapeTelegramHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([\\_*`\[])/g, "\\$1");
}
