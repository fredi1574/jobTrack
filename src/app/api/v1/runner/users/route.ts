import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { normalizeResumePreferences } from "@/lib/resume-preferences";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

function normalizeKey(company: string, position: string): string {
  return `${company.trim().toLowerCase()}::${position.trim().toLowerCase()}`;
}

export async function GET(request: NextRequest) {
  const auth = authenticateRunnerRequest(request);
  if (!auth.ok) return auth.response;

  const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim() || null;
  const ownerFallbackKey = process.env.GEMINI_API_KEY?.trim() || null;
  const targetUserId = new URL(request.url).searchParams.get("userId")?.trim();

  try {
    const users = await prisma.user.findMany({
      where: {
        masterResume: { not: Prisma.DbNull },
        ...(targetUserId ? { id: targetUserId } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        telegramChatId: true,
        agentMinFitScore: true,
        resumePreferences: true,
        geminiApiKeyEncrypted: true,
        masterResume: true,
        applications: {
          select: {
            company: true,
            position: true,
            url: true,
          },
          orderBy: { appliedAt: "desc" },
          take: 500,
        },
      },
    });

    const activeUsers = [];

    for (const user of users) {
      let geminiApiKey = user.geminiApiKeyEncrypted
        ? decryptSecret(user.geminiApiKeyEncrypted)
        : null;

      if (!geminiApiKey && ownerId && user.id === ownerId && ownerFallbackKey) {
        geminiApiKey = ownerFallbackKey;
      }

      if (!geminiApiKey) continue;

      const existingUrls: string[] = [];
      const existingKeys: string[] = [];
      for (const app of user.applications) {
        if (app.url) existingUrls.push(app.url.trim().toLowerCase());
        existingKeys.push(normalizeKey(app.company, app.position));
      }

      activeUsers.push({
        id: user.id,
        name: user.name || user.email,
        minFitScore: user.agentMinFitScore ?? 70,
        resumePreferences: normalizeResumePreferences(user.resumePreferences),
        masterResume: user.masterResume,
        geminiApiKey,
        hasTelegram: Boolean(
          user.telegramChatId?.trim() ||
            (ownerId &&
              user.id === ownerId &&
              process.env.TELEGRAM_CHAT_ID?.trim()),
        ),
        existingUrls,
        existingKeys,
      });
    }

    return NextResponse.json({ users: activeUsers });
  } catch (error) {
    console.error("GET /api/v1/runner/users error:", error);
    return NextResponse.json(
      { error: "Failed to load runner users." },
      { status: 500 },
    );
  }
}
