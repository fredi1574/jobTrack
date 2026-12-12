import "server-only";

import { getServerAuthSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeResumePreferences } from "@/lib/resume-preferences";
import type { Application, Contact } from "@prisma/client";

export async function getCurrentUserApplications(): Promise<Application[]> {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return [];

  try {
    return await prisma.application.findMany({
      where: { UserId: userId },
      orderBy: [{ pinned: "desc" }, { appliedAt: "desc" }],
    });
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
    return await prisma.contact.findMany({
      where: { userId },
      orderBy: { name: "asc" },
    });
  } catch (error) {
    console.error("Failed to fetch contacts:", error);
    return [];
  }
}

export async function getCurrentUserAgentSettings() {
  const session = await getServerAuthSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const [user, apiKeys] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        telegramChatId: true,
        agentMinFitScore: true,
        resumePreferences: true,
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

  return {
    telegramChatId: user?.telegramChatId ?? "",
    agentMinFitScore: user?.agentMinFitScore ?? 70,
    resumePreferences: normalizeResumePreferences(user?.resumePreferences),
    telegramBotConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    telegramBotUsername:
      process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || "",
    apiKeys,
  };
}
