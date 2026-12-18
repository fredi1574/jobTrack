"use server";

import { hashApiKey } from "@/lib/api-auth";
import { getServerAuthSession } from "@/lib/auth";
import { encryptSecret, maskApiKey } from "@/lib/crypto";
import { SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/currency";
import { sendPhoneNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  resumePreferencesSchema,
  type ResumePreferences,
} from "@/lib/resume-preferences";
import { Prisma } from "@prisma/client";
import { settingsTag } from "@/lib/cache-tags";
import crypto from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Key name is required.")
    .max(80, "Key name must be 80 characters or fewer."),
});

const notificationSettingsSchema = z.object({
  telegramChatId: z.string().trim().max(64).optional(),
  agentMinFitScore: z.coerce
    .number()
    .int("Minimum fit score must be a whole number.")
    .min(0, "Minimum fit score must be between 0 and 100.")
    .max(100, "Minimum fit score must be between 0 and 100.")
    .optional(),
});

export async function createApiKey(name: string) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const parsed = createApiKeySchema.safeParse({ name });
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid key name.",
    };
  }

  const existingCount = await prisma.apiKey.count({
    where: { userId: session.user.id },
  });
  if (existingCount >= 10) {
    return {
      success: false as const,
      error: "You can have at most 10 active API keys. Revoke an unused one first.",
    };
  }

  const rawKey = `jt_${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 11);
  const keyHash = hashApiKey(rawKey);

  try {
    const created = await prisma.apiKey.create({
      data: {
        userId: session.user.id,
        name: parsed.data.name,
        keyPrefix,
        keyHash,
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        lastUsedAt: true,
        createdAt: true,
      },
    });

    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return {
      success: true as const,
      apiKey: created,
      rawKey,
    };
  } catch (error) {
    console.error("Failed to create API key:", error);
    return { success: false as const, error: "Failed to create API key." };
  }
}

export async function revokeApiKey(id: string) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  try {
    const result = await prisma.apiKey.deleteMany({
      where: { id, userId: session.user.id },
    });
    if (result.count === 0) {
      return { success: false as const, error: "API key not found." };
    }
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to revoke API key:", error);
    return { success: false as const, error: "Failed to revoke API key." };
  }
}

export async function updateNotificationSettings(input: {
  telegramChatId?: string;
  agentMinFitScore?: number;
}) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const parsed = notificationSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid notification settings.",
    };
  }

  try {
    const updateData: Prisma.UserUpdateInput = {};

    if (parsed.data.telegramChatId !== undefined) {
      const currentUser = await prisma.user.findUnique({
        where: { id: session.user.id },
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
        where: { id: session.user.id },
        data: updateData,
      });
    }
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to update notification settings:", error);
    return {
      success: false as const,
      error: "Failed to save notification settings.",
    };
  }
}

export async function disconnectTelegram() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        telegramChatId: null,
        telegramLinkToken: null,
        telegramLinkTokenExpiresAt: null,
      },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to disconnect Telegram:", error);
    return {
      success: false as const,
      error: "Failed to disconnect Telegram.",
    };
  }
}

export async function generateTelegramLinkToken() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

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
      where: { id: session.user.id },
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

export async function sendTestNotification() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const rl = await checkRateLimit(`test-notif:${session.user.id}`, {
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
    session.user.id,
  );

  if (!result.sent) {
    return {
      success: false as const,
      error:
        result.errors[0] ||
        'Telegram is not connected yet. Click "Connect Telegram in 1 Click" above and tap Start in the bot.',
    };
  }

  return {
    success: true as const,
    channels: result.channels,
  };
}

export async function updateResumePreferences(input: ResumePreferences) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const parsed = resumePreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid resume preferences.",
    };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        resumePreferences: parsed.data as unknown as Prisma.InputJsonValue,
      },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const, resumePreferences: parsed.data };
  } catch (error) {
    console.error("Failed to update resume preferences:", error);
    return {
      success: false as const,
      error: "Failed to save resume preferences.",
    };
  }
}

export async function updateGeminiApiKey(rawKey: string) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const trimmed = rawKey.trim();
  if (trimmed.length < 16 || trimmed.length > 200) {
    return {
      success: false as const,
      error: "Please enter a valid Google Gemini API key.",
    };
  }

  try {
    const encrypted = encryptSecret(trimmed);
    await prisma.user.update({
      where: { id: session.user.id },
      data: { geminiApiKeyEncrypted: encrypted },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return {
      success: true as const,
      masked: maskApiKey(trimmed),
    };
  } catch (error) {
    console.error("Failed to save Gemini API key:", error);
    return {
      success: false as const,
      error: "Failed to encrypt and save Gemini API key.",
    };
  }
}

export async function clearGeminiApiKey() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { geminiApiKeyEncrypted: null },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to remove Gemini API key:", error);
    return { success: false as const, error: "Failed to remove Gemini API key." };
  }
}

export async function updateMasterResumeJson(jsonText: string) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const trimmed = jsonText.trim();
  if (!trimmed) {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { masterResume: Prisma.DbNull },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const };
  }

  if (trimmed.length > 100_000) {
    return {
      success: false as const,
      error: "Resume JSON is too large (max 100 KB).",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      success: false as const,
      error: "Invalid JSON syntax. Please check commas and quotes.",
    };
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !(parsed as { contact?: { fullName?: string } }).contact?.fullName
  ) {
    return {
      success: false as const,
      error:
        'Master resume JSON must be an object containing at least "contact.fullName".',
    };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { masterResume: parsed as Prisma.InputJsonValue },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to save master resume:", error);
    return { success: false as const, error: "Failed to save master resume." };
  }
}

export async function updateCurrency(rawCurrency: string) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const upper = rawCurrency.trim().toUpperCase();
  if (!SUPPORTED_CURRENCIES.includes(upper as CurrencyCode)) {
    return { success: false as const, error: "Unsupported currency." };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { currency: upper },
    });
    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/");
    revalidatePath("/statistics");
    revalidatePath("/settings");
    return { success: true as const, currency: upper as CurrencyCode };
  } catch (error) {
    console.error("Failed to update currency:", error);
    return { success: false as const, error: "Failed to save currency." };
  }
}
