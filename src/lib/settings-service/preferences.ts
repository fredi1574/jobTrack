import "server-only";

import { revalidateSettingsViews } from "@/lib/action-helpers";
import { encryptSecret, maskApiKey } from "@/lib/crypto";
import { SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import {
  resumePreferencesSchema,
  type ResumePreferences,
} from "@/lib/resume-preferences";
import { Prisma } from "@prisma/client";

export async function updateResumePreferencesForUser(
  userId: string,
  input: ResumePreferences,
) {
  const parsed = resumePreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid resume preferences.",
    };
  }

  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        resumePreferences: parsed.data as unknown as Prisma.InputJsonValue,
      },
    });
    revalidateSettingsViews(userId);
    return { success: true as const, resumePreferences: parsed.data };
  } catch (error) {
    console.error("Failed to update resume preferences:", error);
    return {
      success: false as const,
      error: "Failed to save resume preferences.",
    };
  }
}

export async function updateGeminiApiKeyForUser(
  userId: string,
  rawKey: string,
) {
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
      where: { id: userId },
      data: { geminiApiKeyEncrypted: encrypted },
    });
    revalidateSettingsViews(userId);
    return { success: true as const, masked: maskApiKey(trimmed) };
  } catch (error) {
    console.error("Failed to save Gemini API key:", error);
    return {
      success: false as const,
      error: "Failed to encrypt and save Gemini API key.",
    };
  }
}

export async function clearGeminiApiKeyForUser(userId: string) {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { geminiApiKeyEncrypted: null },
    });
    revalidateSettingsViews(userId);
    return { success: true as const };
  } catch (error) {
    console.error("Failed to remove Gemini API key:", error);
    return {
      success: false as const,
      error: "Failed to remove Gemini API key.",
    };
  }
}

export async function updateMasterResumeJsonForUser(
  userId: string,
  jsonText: string,
) {
  const trimmed = jsonText.trim();
  if (!trimmed) {
    await prisma.user.update({
      where: { id: userId },
      data: { masterResume: Prisma.DbNull },
    });
    revalidateSettingsViews(userId);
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
      where: { id: userId },
      data: { masterResume: parsed as Prisma.InputJsonValue },
    });
    revalidateSettingsViews(userId);
    return { success: true as const };
  } catch (error) {
    console.error("Failed to save master resume:", error);
    return { success: false as const, error: "Failed to save master resume." };
  }
}

export async function updateCurrencyForUser(
  userId: string,
  rawCurrency: string,
) {
  const upper = rawCurrency.trim().toUpperCase();
  if (!SUPPORTED_CURRENCIES.includes(upper as CurrencyCode)) {
    return { success: false as const, error: "Unsupported currency." };
  }

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { currency: upper },
    });
    revalidateSettingsViews(userId, true);
    return { success: true as const, currency: upper as CurrencyCode };
  } catch (error) {
    console.error("Failed to update currency:", error);
    return { success: false as const, error: "Failed to save currency." };
  }
}
