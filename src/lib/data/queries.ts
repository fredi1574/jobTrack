import "server-only";

import { getServerAuthSession } from "@/lib/auth";
import {
  applicationsTag,
  contactsTag,
  settingsTag,
} from "@/lib/cache-tags";
import { decryptSecret, maskApiKey } from "@/lib/crypto";
import { isManualJobSearchConfigured } from "@/lib/job-search-trigger";
import { prisma } from "@/lib/prisma";
import { normalizeResumePreferences } from "@/lib/resume-preferences";
import type { Application, Contact } from "@prisma/client";
import { unstable_cache } from "next/cache";

const QUERY_REVALIDATE_SECONDS = 60;

function hydrateApplicationDates(app: Application): Application {
  return {
    ...app,
    appliedAt: new Date(app.appliedAt),
    lastStatusChangeDate: app.lastStatusChangeDate
      ? new Date(app.lastStatusChangeDate)
      : null,
    interviewDate: app.interviewDate ? new Date(app.interviewDate) : null,
  };
}

function getCachedApplications(userId: string) {
  return unstable_cache(
    async () => {
      return prisma.application.findMany({
        where: { UserId: userId },
        orderBy: [{ pinned: "desc" }, { appliedAt: "desc" }],
      });
    },
    ["user-applications", userId],
    {
      revalidate: QUERY_REVALIDATE_SECONDS,
      tags: [applicationsTag(userId)],
    },
  )();
}

function getCachedContacts(userId: string) {
  return unstable_cache(
    async () => {
      return prisma.contact.findMany({
        where: { userId },
        orderBy: { name: "asc" },
      });
    },
    ["user-contacts", userId],
    {
      revalidate: QUERY_REVALIDATE_SECONDS,
      tags: [contactsTag(userId)],
    },
  )();
}

function getCachedRawAgentSettings(userId: string) {
  return unstable_cache(
    async () => {
      const [user, apiKeys] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            telegramChatId: true,
            agentMinFitScore: true,
            resumePreferences: true,
            geminiApiKeyEncrypted: true,
            masterResume: true,
          },
        }),
        prisma.apiKey.findMany({
          where: { userId },
          select: {
            id: true,
            name: true,
            keyPrefix: true,
            lastUsedAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);
      return { user, apiKeys };
    },
    ["user-agent-settings", userId],
    {
      revalidate: QUERY_REVALIDATE_SECONDS,
      tags: [settingsTag(userId)],
    },
  )();
}

export async function getCurrentUserApplications(): Promise<Application[]> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return [];

  try {
    const applications = await getCachedApplications(userId);
    return applications.map(hydrateApplicationDates);
  } catch (error) {
    console.error("Failed to fetch applications:", error);
    return [];
  }
}

export async function getCurrentUserContacts(): Promise<Contact[]> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return [];

  try {
    return await getCachedContacts(userId);
  } catch (error) {
    console.error("Failed to fetch contacts:", error);
    return [];
  }
}

export async function getCurrentUserAgentSettings() {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const { user, apiKeys } = await getCachedRawAgentSettings(userId);

  const decryptedGeminiKey = user?.geminiApiKeyEncrypted
    ? decryptSecret(user.geminiApiKeyEncrypted)
    : null;
  const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
  const isOwner = Boolean(ownerId && userId === ownerId);
  const isOwnerFallbackEligible = Boolean(
    isOwner && process.env.GEMINI_API_KEY?.trim(),
  );
  const inviteCodes = isOwner
    ? (process.env.INVITE_CODES?.trim() || "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];
  const appUrl =
    process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
    "https://job-track-five.vercel.app";

  return {
    telegramChatId: user?.telegramChatId ?? "",
    agentMinFitScore: user?.agentMinFitScore ?? 70,
    resumePreferences: normalizeResumePreferences(user?.resumePreferences),
    hasGeminiApiKey: Boolean(decryptedGeminiKey),
    geminiApiKeyMasked: decryptedGeminiKey
      ? maskApiKey(decryptedGeminiKey)
      : "",
    isOwner,
    inviteCodes,
    appUrl,
    isOwnerFallbackEligible,
    masterResume: user?.masterResume ?? null,
    manualSearchConfigured: isManualJobSearchConfigured(),
    telegramBotConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    telegramBotUsername:
      process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || "",
    apiKeys: apiKeys.map((key) => ({
      ...key,
      createdAt: new Date(key.createdAt),
      lastUsedAt: key.lastUsedAt ? new Date(key.lastUsedAt) : null,
    })),
  };
}
