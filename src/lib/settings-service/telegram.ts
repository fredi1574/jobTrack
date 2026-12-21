import "server-only";

import { revalidateSettingsViews } from "@/lib/action-helpers";
import { sendPhoneNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { Prisma } from "@prisma/client";
import crypto from "node:crypto";
import { z } from "zod";

const notificationSettingsSchema = z.object({
  telegramChatId: z.string().trim().max(64).optional(),
  agentMinFitScore: z.coerce
    .number()
    .int("Minimum fit score must be a whole number.")
    .min(0, "Minimum fit score must be between 0 and 100.")
    .max(100, "Minimum fit score must be between 0 and 100.")
    .optional(),
});

export async function updateNotificationSettingsForUser(
  userId: string,
  input: { telegramChatId?: string; agentMinFitScore?: number },
) {
  const parsed = notificationSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error:
        parsed.error.issues[0]?.message || "Invalid notification settings.",
    };
  }

  try {
    const updateData: Prisma.UserUpdateInput = {};

    if (parsed.data.telegramChatId !== undefined) {
      const currentUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { telegramChatId: true },
      });
      const requestedChatId = parsed.data.telegramChatId || null;
      if (
        requestedChatId !== null &&
        requestedChatId !== currentUser?.telegramChatId
      ) {
        return {
          success: false as const,
          error:
            'Please use "Connect Telegram in 1 Click" to verify and link your Telegram account.',
        };
      }
      if (requestedChatId === null) {
        updateData.telegramChatId = null;
      }
    }

    if (parsed.data.agentMinFitScore !== undefined) {
      updateData.agentMinFitScore = parsed.data.agentMinFitScore;
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.user.update({
        where: { id: userId },
        data: updateData,
      });
    }
    revalidateSettingsViews(userId);
    return { success: true as const };
  } catch (error) {
    console.error("Failed to update notification settings:", error);
    return {
      success: false as const,
      error: "Failed to save notification settings.",
    };
  }
}

export async function disconnectTelegramForUser(userId: string) {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        telegramChatId: null,
        telegramLinkToken: null,
        telegramLinkTokenExpiresAt: null,
      },
    });
    revalidateSettingsViews(userId);
    return { success: true as const };
  } catch (error) {
    console.error("Failed to disconnect Telegram:", error);
    return {
      success: false as const,
      error: "Failed to disconnect Telegram.",
    };
  }
}

export async function generateTelegramLinkTokenForUser(userId: string) {
  const botUsername =
    process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || "";
  if (!botUsername || !process.env.TELEGRAM_BOT_TOKEN?.trim()) {
    return {
      success: false as const,
      error: "Telegram bot is not configured on the server yet.",
    };
  }

  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        telegramLinkToken: token,
        telegramLinkTokenExpiresAt: expiresAt,
      },
    });

    return {
      success: true as const,
      deepLink: `https://t.me/${botUsername}?start=link_${token}`,
      expiresInMinutes: 15,
    };
  } catch (error) {
    console.error("Failed to generate Telegram link token:", error);
    return {
      success: false as const,
      error: "Failed to generate Telegram connection link.",
    };
  }
}

export async function sendTestNotificationForUser(userId: string) {
  const rl = await checkRateLimit(`test-notif:${userId}`, {
    limit: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    return {
      success: false as const,
      error: `Too many test messages. Please wait ${rl.retryAfterSeconds}s before trying again.`,
    };
  }

  const result = await sendPhoneNotification(
    {
      title: "JobTrack Test Notification",
      message:
        "Your Telegram notifications are connected! You'll receive alerts here whenever your agent finds matching jobs.",
    },
    userId,
  );

  if (!result.sent) {
    return {
      success: false as const,
      error:
        result.errors[0] ||
        'Telegram is not connected yet. Click "Connect Telegram in 1 Click" above and tap Start in the bot.',
    };
  }

  return { success: true as const, channels: result.channels };
}
