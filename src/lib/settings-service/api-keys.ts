import "server-only";

import { revalidateSettingsViews } from "@/lib/action-helpers";
import { hashApiKey } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import crypto from "node:crypto";
import { z } from "zod";

const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Key name is required.")
    .max(80, "Key name must be 80 characters or fewer."),
});

export async function createApiKeyForUser(userId: string, name: string) {
  const parsed = createApiKeySchema.safeParse({ name });
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid key name.",
    };
  }

  const existingCount = await prisma.apiKey.count({ where: { userId } });
  if (existingCount >= 10) {
    return {
      success: false as const,
      error:
        "You can have at most 10 active API keys. Revoke an unused one first.",
    };
  }

  const rawKey = `jt_${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 11);
  const keyHash = hashApiKey(rawKey);

  try {
    const created = await prisma.apiKey.create({
      data: {
        userId,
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

    revalidateSettingsViews(userId);
    return { success: true as const, apiKey: created, rawKey };
  } catch (error) {
    console.error("Failed to create API key:", error);
    return { success: false as const, error: "Failed to create API key." };
  }
}

export async function revokeApiKeyForUser(userId: string, id: string) {
  try {
    const result = await prisma.apiKey.deleteMany({
      where: { id, userId },
    });
    if (result.count === 0) {
      return { success: false as const, error: "API key not found." };
    }
    revalidateSettingsViews(userId);
    return { success: true as const };
  } catch (error) {
    console.error("Failed to revoke API key:", error);
    return { success: false as const, error: "Failed to revoke API key." };
  }
}
