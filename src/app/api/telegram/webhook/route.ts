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

const MIN_SCORE_PRESETS = [55, 60, 65, 70, 75, 80] as const;

function buildMinScoreButtons(currentScore: number): TelegramInlineButton[][] {
  const buttons: TelegramInlineButton[] = MIN_SCORE_PRESETS.map((score) => ({
    text: score === currentScore ? `• ${score} •` : String(score),
    callback_data: `minscore:${score}`,
  }));
  return [buttons.slice(0, 3), buttons.slice(3)];
}

function buildMinScoreMessage(currentScore: number, updated = false): string {
  const header = updated
    ? `*🎯 Minimum AI Fit Score Updated: ${currentScore}/100*`
    : `*🎯 Minimum AI Fit Score: ${currentScore}/100*`;
  return [
    header,
    "",
    "Only jobs scoring at or above this threshold will be saved to JobTrack and sent to Telegram.",
    "",
    "Tap a preset below, or send `/minscore <0-100>` (e.g. `/minscore 65`).",
  ].join("\n");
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
        "",
        "Tip: Send `/minscore` anytime to view or change your minimum AI job match score.",
      ].join("\n"),
    );
    return NextResponse.json({ ok: true });
  }

  // Handle /minscore [0-100] (or /score [0-100]) to view or update the agent's minimum AI fit score
  if (
    messageChatId &&
    (/^\/(minscore|score)(?:@\w+)?(?:\s+.*)?$/i.test(incomingText))
  ) {
    const userId = await resolveUserIdByChatId(String(messageChatId));
    if (!userId) {
      await sendTelegramDirectMessage(
        messageChatId,
        "Your Telegram Chat ID is not linked to a JobTrack account yet. Send `/id` to get your Chat ID and save it in JobTrack Settings.",
      );
      return NextResponse.json({ ok: true });
    }

    const parts = incomingText.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { agentMinFitScore: true },
      });
      const currentScore = user?.agentMinFitScore ?? 70;
      await sendTelegramDirectMessage(
        messageChatId,
        buildMinScoreMessage(currentScore, false),
        buildMinScoreButtons(currentScore),
      );
      return NextResponse.json({ ok: true });
    }

    const rawVal = parts[1];
    const parsedScore = Number(rawVal);
    if (
      !/^\d{1,3}$/.test(rawVal) ||
      !Number.isInteger(parsedScore) ||
      parsedScore < 0 ||
      parsedScore > 100
    ) {
      await sendTelegramDirectMessage(
        messageChatId,
        "Please provide a whole number between `0` and `100`, e.g. `/minscore 65`.",
      );
      return NextResponse.json({ ok: true });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { agentMinFitScore: parsedScore },
    });

    await sendTelegramDirectMessage(
      messageChatId,
      buildMinScoreMessage(parsedScore, true),
      buildMinScoreButtons(parsedScore),
    );
    return NextResponse.json({ ok: true });
  }

  // Handle inline button taps: "minscore:<0-100>", "apply:<id>", "save:<id>", or "skip:<id>"
  const cb = update.callback_query;
  if (cb?.id && cb.data && cb.message?.chat?.id) {
    const chatId = String(cb.message.chat.id);
    const messageId = cb.message.message_id;
    const [action, payload] = cb.data.split(":", 2);

    if (action === "minscore") {
      const score = Number(payload);
      if (
        !payload ||
        !/^\d{1,3}$/.test(payload) ||
        !Number.isInteger(score) ||
        score < 0 ||
        score > 100
      ) {
        await answerTelegramCallbackQuery(cb.id, "Invalid score value.");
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

      await prisma.user.update({
        where: { id: userId },
        data: { agentMinFitScore: score },
      });

      await answerTelegramCallbackQuery(
        cb.id,
        `🎯 Minimum fit score set to ${score}/100`,
      );
      await editTelegramMessage(
        chatId,
        messageId,
        buildMinScoreMessage(score, true),
        buildMinScoreButtons(score),
      );
      return NextResponse.json({ ok: true });
    }

    const applicationId = payload;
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
