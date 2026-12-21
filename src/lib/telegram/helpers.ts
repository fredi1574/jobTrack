import "server-only";

import { settingsTag } from "@/lib/cache-tags";
import {
  answerTelegramCallbackQuery,
  sendTelegramDirectMessage,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  normalizeResumePreferences,
  resumePreferencesSchema,
  type ResumePreferences,
} from "@/lib/resume-preferences";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { TELEGRAM_BOT_COMMANDS } from "./menus";

export interface TelegramUpdate {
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

export function verifyWebhookSecret(request: NextRequest): boolean {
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

export async function resolveUserIdByChatId(
  chatId: string,
): Promise<string | null> {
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

export const UNLINKED_COMMAND_MESSAGE =
  "Your Telegram account is not linked to JobTrack yet. Open JobTrack → <b>Settings</b> and click <b>Connect Telegram in 1 Click</b> to verify and link your account.";

export const UNLINKED_CALLBACK_ALERT =
  "Your Telegram Chat ID is not linked in JobTrack Settings.";

export async function requireLinkedUserForCommand(
  chatId: number,
): Promise<string | null> {
  const userId = await resolveUserIdByChatId(String(chatId));
  if (!userId) {
    await sendTelegramDirectMessage(chatId, UNLINKED_COMMAND_MESSAGE);
    return null;
  }
  return userId;
}

export async function requireLinkedUserForCallback(
  callbackId: string,
  chatId: string,
): Promise<string | null> {
  const userId = await resolveUserIdByChatId(chatId);
  if (!userId) {
    await answerTelegramCallbackQuery(callbackId, UNLINKED_CALLBACK_ALERT, true);
    return null;
  }
  return userId;
}

export function getTelegramAppUrl(): string {
  return (
    process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
    "https://job-track-five.vercel.app"
  );
}

export function clampListItems(
  items: string[],
  maxItems: number,
  maxLen: number,
): string[] {
  return items
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export async function getUserResumePreferences(
  userId: string,
): Promise<ResumePreferences> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { resumePreferences: true },
  });
  return normalizeResumePreferences(user?.resumePreferences);
}

export async function saveUserResumePreferences(
  userId: string,
  prefs: ResumePreferences,
): Promise<ResumePreferences> {
  const normalized = resumePreferencesSchema.parse(prefs);
  await prisma.user.update({
    where: { id: userId },
    data: {
      resumePreferences: normalized as unknown as Prisma.InputJsonValue,
    },
  });
  revalidateTag(settingsTag(userId));
  return normalized;
}

let botCommandsSynced = false;

export async function ensureTelegramBotCommands(): Promise<void> {
  if (botCommandsSynced) return;
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/setMyCommands`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commands: TELEGRAM_BOT_COMMANDS }),
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (res.ok) {
      botCommandsSynced = true;
    }
  } catch (err) {
    console.warn("Could not sync Telegram bot menu commands:", err);
  }
}
