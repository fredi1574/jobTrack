import "server-only";

import { getServerAuthSession } from "@/lib/auth";
import {
  applicationsTag,
  contactsTag,
  settingsTag,
} from "@/lib/cache-tags";
import { decryptSecret, maskApiKey } from "@/lib/crypto";
import { normalizeCurrency, type CurrencyCode } from "@/lib/currency";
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
    lastRemindedAt: app.lastRemindedAt ? new Date(app.lastRemindedAt) : null,
  };
}

function getCachedApplications(userId: string) {
  return unstable_cache(
    async () => {
      const rows = await prisma.application.findMany({
        where: { UserId: userId },
        select: {
          id: true,
          UserId: true,
          company: true,
          position: true,
          location: true,
          url: true,
          status: true,
          lastStatusChangeDate: true,
          notes: true,
          resumeUrl: true,
          appliedAt: true,
          jobSource: true,
          salary: true,
          interviewDate: true,
          lastRemindedAt: true,
          pinned: true,
        },
        orderBy: [{ pinned: "desc" }, { appliedAt: "desc" }],
      });
      return rows;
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
      const [user, apiKeys, agentRuns] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            telegramChatId: true,
            currency: true,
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
        prisma.agentRun
          .findMany({
            where: { userId },
            select: {
              id: true,
              trigger: true,
              status: true,
              totalRaw: true,
              freshCount: true,
              matchedCount: true,
              createdCount: true,
              minFitScore: true,
              errorMessage: true,
              startedAt: true,
              finishedAt: true,
            },
            orderBy: { startedAt: "desc" },
            take: 10,
          })
          .catch(() => []),
      ]);
      return { user, apiKeys, agentRuns };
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

function getCachedInterviewedApplicationIds(userId: string) {
  return unstable_cache(
    async () => {
      const rows = await prisma.applicationStatusHistory.findMany({
        where: {
          application: { UserId: userId },
          toStatus: { in: ["Interview", "Offer"] },
        },
        select: { applicationId: true },
        distinct: ["applicationId"],
      });
      return rows.map((r) => r.applicationId);
    },
    ["user-interviewed-app-ids", userId],
    {
      revalidate: QUERY_REVALIDATE_SECONDS,
      tags: [applicationsTag(userId)],
    },
  )();
}

export async function getCurrentUserInterviewedApplicationIds(): Promise<
  string[]
> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return [];

  try {
    return await getCachedInterviewedApplicationIds(userId);
  } catch (error) {
    console.error("Failed to fetch interviewed application IDs:", error);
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

function getCachedUserCurrency(userId: string) {
  return unstable_cache(
    async () => {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { currency: true },
      });
      return normalizeCurrency(user?.currency);
    },
    ["user-currency", userId],
    {
      revalidate: QUERY_REVALIDATE_SECONDS,
      tags: [settingsTag(userId)],
    },
  )();
}

export async function getCurrentUserCurrency(): Promise<CurrencyCode> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return "ILS";

  try {
    return await getCachedUserCurrency(userId);
  } catch {
    return "ILS";
  }
}

export async function getCurrentUserAgentSettings() {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const { user, apiKeys, agentRuns } = await getCachedRawAgentSettings(userId);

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
    currency: normalizeCurrency(user?.currency),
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
    agentRuns: agentRuns.map((run) => ({
      ...run,
      startedAt: new Date(run.startedAt),
      finishedAt: run.finishedAt ? new Date(run.finishedAt) : null,
    })),
  };
}
