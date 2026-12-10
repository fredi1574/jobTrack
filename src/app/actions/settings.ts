"use server";

import { hashApiKey } from "@/lib/api-auth";
import { getServerAuthSession } from "@/lib/auth";
import { isSafeNtfyUrl, sendPhoneNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Key name is required.")
    .max(80, "Key name must be 80 characters or fewer."),
});

const notificationSettingsSchema = z.object({
  telegramChatId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .default("")
    .refine(
      (val) => !val || /^-?\d+$/.test(val),
      "Telegram Chat ID must be numeric (e.g. 123456789).",
    ),
  ntfyTopicUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine(
      (val) => !val || isSafeNtfyUrl(val),
      "ntfy Topic URL must be a valid public https:// URL with a topic path (e.g. https://ntfy.sh/my-secret-topic).",
    ),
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
    revalidatePath("/settings");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to revoke API key:", error);
    return { success: false as const, error: "Failed to revoke API key." };
  }
}

export async function updateNotificationSettings(input: {
  telegramChatId: string;
  ntfyTopicUrl: string;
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
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        telegramChatId: parsed.data.telegramChatId || null,
        ntfyTopicUrl: parsed.data.ntfyTopicUrl || null,
      },
    });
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

export async function sendTestNotification() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false as const, error: "Unauthorized" };
  }

  const result = await sendPhoneNotification(
    {
      title: "JobTrack Test Notification",
      message:
        "Your phone notifications are connected! You'll receive alerts here whenever your agent finds matching jobs.",
    },
    session.user.id,
  );

  if (!result.sent) {
    return {
      success: false as const,
      error:
        result.errors[0] ||
        "No notification channel configured yet. Save a Telegram Chat ID or ntfy Topic URL first.",
    };
  }

  return {
    success: true as const,
    channels: result.channels,
  };
}
