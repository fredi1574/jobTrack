import "server-only";

import { settingsTag } from "@/lib/cache-tags";
import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  escapeTelegramHtml,
  sendTelegramDirectMessage,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import {
  requireLinkedUserForCallback,
  requireLinkedUserForCommand,
} from "../helpers";
import { buildMinScoreButtons, buildMinScoreMessage } from "../menus";

export async function handleDeepLinkStart(
  chatId: number,
  token: string,
): Promise<void> {
  const targetUser = await prisma.user.findUnique({
    where: { telegramLinkToken: token },
    select: {
      id: true,
      name: true,
      email: true,
      telegramLinkTokenExpiresAt: true,
    },
  });

  if (
    !targetUser ||
    !targetUser.telegramLinkTokenExpiresAt ||
    targetUser.telegramLinkTokenExpiresAt.getTime() < Date.now()
  ) {
    await sendTelegramDirectMessage(
      chatId,
      "⚠️ This connection link has expired or is invalid. Please click <b>Connect Telegram in 1 Click</b> again in JobTrack Settings.",
    );
    return;
  }

  const chatIdStr = String(chatId);
  const conflict = await prisma.user.findFirst({
    where: {
      telegramChatId: chatIdStr,
      id: { not: targetUser.id },
    },
    select: { id: true },
  });

  const conflictMsg =
    "⚠️ This Telegram account is already linked to a different JobTrack user. Disconnect it there first, then try again.";

  if (conflict) {
    await sendTelegramDirectMessage(chatId, conflictMsg);
    return;
  }

  try {
    await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        telegramChatId: chatIdStr,
        telegramLinkToken: null,
        telegramLinkTokenExpiresAt: null,
      },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      await sendTelegramDirectMessage(chatId, conflictMsg);
      return;
    }
    throw err;
  }
  revalidateTag(settingsTag(targetUser.id));

  const displayUser = escapeTelegramHtml(targetUser.name || targetUser.email);
  await sendTelegramDirectMessage(
    chatId,
    [
      "<b>✅ Telegram Connected!</b>",
      "",
      `Your Telegram is now linked to your JobTrack account (${displayUser}).`,
      "",
      "Try <code>/search</code> to run a job search right now, <code>/filters</code> to edit your criteria, <code>/minscore</code> to set your AI match threshold, or <code>/resume</code> to customize resume tailoring.",
    ].join("\n"),
  );
}

function parseScoreArg(raw: string): number | null {
  const parsed = Number(raw);
  if (
    !raw ||
    !/^\d{1,3}$/.test(raw) ||
    !Number.isInteger(parsed) ||
    parsed < 0 ||
    parsed > 100
  ) {
    return null;
  }
  return parsed;
}

export async function handleMinScoreCommand(
  chatId: number,
  incomingText: string,
): Promise<void> {
  const userId = await requireLinkedUserForCommand(chatId);
  if (!userId) return;

  const parts = incomingText.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { agentMinFitScore: true },
    });
    const currentScore = user?.agentMinFitScore ?? 70;
    await sendTelegramDirectMessage(
      chatId,
      buildMinScoreMessage(currentScore, false),
      buildMinScoreButtons(currentScore),
    );
    return;
  }

  const parsedScore = parseScoreArg(parts[1]);
  if (parsedScore === null) {
    await sendTelegramDirectMessage(
      chatId,
      "Please provide a whole number between <code>0</code> and <code>100</code>, e.g. <code>/minscore 65</code>.",
    );
    return;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { agentMinFitScore: parsedScore },
  });
  revalidateTag(settingsTag(userId));

  await sendTelegramDirectMessage(
    chatId,
    buildMinScoreMessage(parsedScore, true),
    buildMinScoreButtons(parsedScore),
  );
}

export async function handleMinScoreCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  payload: string,
): Promise<void> {
  const score = parseScoreArg(payload);
  if (score === null) {
    await answerTelegramCallbackQuery(callbackId, "Invalid score value.");
    return;
  }

  const userId = await requireLinkedUserForCallback(callbackId, chatId);
  if (!userId) return;

  await prisma.user.update({
    where: { id: userId },
    data: { agentMinFitScore: score },
  });
  revalidateTag(settingsTag(userId));

  await answerTelegramCallbackQuery(
    callbackId,
    `🎯 Minimum fit score set to ${score}/100`,
  );
  await editTelegramMessage(
    chatId,
    messageId,
    buildMinScoreMessage(score, true),
    buildMinScoreButtons(score),
  );
}
