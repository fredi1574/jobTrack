import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  escapeTelegramMarkdown,
  sendTelegramDirectMessage,
  type TelegramInlineButton,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

interface TelegramUpdate {
  message?: {
    message_id: number;
    text?: string;
    chat: {
      id: number;
    };
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      message_id: number;
      chat: {
        id: number;
      };
    };
  };
}

function verifyWebhookSecret(request: NextRequest): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expected) return false;

  const provided =
    request.headers.get("x-telegram-bot-api-secret-token")?.trim() || "";
  if (!provided) return false;

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

async function resolveUserIdByChatId(chatId: string): Promise<string | null> {
  const user = await prisma.user.findFirst({
    where: { telegramChatId: chatId },
    select: { id: true },
  });
  if (user?.id) return user.id;

  const envChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
  if (envChatId && ownerId && envChatId === chatId) {
    return ownerId;
  }

  return null;
}

function formatTodayUtc(): string {
  const d = new Date();
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export async function POST(request: NextRequest) {
  if (!verifyWebhookSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Handle /start or /id so new users can get their numeric Chat ID directly from the bot
  const incomingText = update.message?.text?.trim() || "";
  const messageChatId = update.message?.chat?.id;
  if (
    messageChatId &&
    (incomingText.startsWith("/start") || incomingText.startsWith("/id"))
  ) {
    const appUrl =
      process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
      "https://job-track-five.vercel.app";
    await sendTelegramDirectMessage(
      messageChatId,
      [
        "*Welcome to JobTrack Alerts!* 👋",
        "",
        `Your numeric Telegram Chat ID is: \`${messageChatId}\``,
        "",
        `Tap the number above to copy it, paste it into JobTrack → *Settings* (${appUrl}/settings), and click *Save Telegram Settings*.`,
      ].join("\n"),
    );
    return NextResponse.json({ ok: true });
  }

  // Handle inline button taps: "apply:<applicationId>" or "skip:<applicationId>"
  const cb = update.callback_query;
  if (cb?.id && cb.data && cb.message?.chat?.id) {
    const chatId = String(cb.message.chat.id);
    const messageId = cb.message.message_id;
    const [action, applicationId] = cb.data.split(":", 2);

    if (
      !applicationId ||
      (action !== "apply" && action !== "save" && action !== "skip")
    ) {
      await answerTelegramCallbackQuery(cb.id, "Unknown action.");
      return NextResponse.json({ ok: true });
    }

    const userId = await resolveUserIdByChatId(chatId);
    if (!userId) {
      await answerTelegramCallbackQuery(
        cb.id,
        "Your Telegram Chat ID is not linked in JobTrack Settings.",
        true,
      );
      return NextResponse.json({ ok: true });
    }

    const app = await prisma.application.findFirst({
      where: { id: applicationId, UserId: userId },
      select: {
        id: true,
        company: true,
        position: true,
        location: true,
        url: true,
        resumeUrl: true,
      },
    });

    if (!app) {
      await answerTelegramCallbackQuery(
        cb.id,
        "This application is no longer in JobTrack.",
      );
      await editTelegramMessage(
        chatId,
        messageId,
        "_This application was already removed from JobTrack._",
        [],
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "apply") {
      await prisma.application.update({
        where: { id: app.id },
        data: {
          status: "Applied",
          appliedAt: new Date(),
          lastStatusChangeDate: new Date(),
        },
      });

      await answerTelegramCallbackQuery(cb.id, "✅ Marked as Applied!");

      const linkRow: TelegramInlineButton[] = [];
      if (app.url) linkRow.push({ text: "🔗 Open Job", url: app.url });
      if (app.resumeUrl) {
        linkRow.push({ text: "📄 Tailored CV", url: app.resumeUrl });
      }

      const locationSuffix = app.location ? ` (${app.location})` : "";
      await editTelegramMessage(
        chatId,
        messageId,
        [
          `*✅ Applied — ${escapeTelegramMarkdown(app.company)}*`,
          `${escapeTelegramMarkdown(app.position)}${escapeTelegramMarkdown(locationSuffix)}`,
          `Updated in JobTrack on ${formatTodayUtc()}.`,
        ].join("\n"),
        linkRow.length > 0 ? [linkRow] : [],
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "save") {
      await prisma.application.update({
        where: { id: app.id },
        data: {
          status: "To Apply",
          pinned: true,
          lastStatusChangeDate: new Date(),
        },
      });

      await answerTelegramCallbackQuery(cb.id, "📌 Saved & pinned in JobTrack!");

      const appUrl =
        process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
        "https://job-track-five.vercel.app";

      const linkRow: TelegramInlineButton[] = [];
      if (app.url) linkRow.push({ text: "🔗 Open Job", url: app.url });
      if (app.resumeUrl) {
        linkRow.push({ text: "📄 Tailored CV", url: app.resumeUrl });
      }

      const actionRow: TelegramInlineButton[] = [
        { text: "🖥️ Open in JobTrack", url: appUrl },
        { text: "✅ Mark Applied", callback_data: `apply:${app.id}` },
      ];

      const locationSuffix = app.location ? ` (${app.location})` : "";
      await editTelegramMessage(
        chatId,
        messageId,
        [
          `*📌 Saved for Later — ${escapeTelegramMarkdown(app.company)}*`,
          `${escapeTelegramMarkdown(app.position)}${escapeTelegramMarkdown(locationSuffix)}`,
          `Pinned under "To Apply" in JobTrack so you can apply later from the site.`,
        ].join("\n"),
        linkRow.length > 0 ? [linkRow, actionRow] : [actionRow],
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "skip") {
      await prisma.application.delete({
        where: { id: app.id },
      });

      await answerTelegramCallbackQuery(cb.id, "❌ Removed from JobTrack.");
      await editTelegramMessage(
        chatId,
        messageId,
        [
          `*❌ Skipped — ${escapeTelegramMarkdown(app.company)}*`,
          escapeTelegramMarkdown(app.position),
          `Removed from your "To Apply" list.`,
        ].join("\n"),
        [],
      );
      return NextResponse.json({ ok: true });
    }
  }

  return NextResponse.json({ ok: true });
}
