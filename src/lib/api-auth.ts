import "server-only";

import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export type AgentAuthResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey, "utf8").digest("hex");
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authenticates machine-to-machine agent requests using `Authorization: Bearer <key>`.
 * 1. Looks up the SHA-256 hash in the multi-user `ApiKey` table.
 * 2. Falls back to optional env-var `JOBTRACK_API_KEY` + `JOBTRACK_AGENT_USER_ID`
 *    for backwards compatibility.
 */
export async function authenticateAgentRequest(
  request: NextRequest,
): Promise<AgentAuthResult> {
  const authHeader = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const providedKey = match?.[1]?.trim();

  if (!providedKey) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  // 1. Multi-user DB API key lookup
  try {
    const keyHash = hashApiKey(providedKey);
    const dbKey = await prisma.apiKey.findUnique({
      where: { keyHash },
      select: { id: true, userId: true },
    });

    if (dbKey) {
      // Update lastUsedAt asynchronously (non-fatal)
      prisma.apiKey
        .update({
          where: { id: dbKey.id },
          data: { lastUsedAt: new Date() },
        })
        .catch(() => {});

      const rl = await checkRateLimit(`api-v1:${dbKey.userId}`, {
        limit: 120,
        windowMs: 60 * 1000,
      });
      if (!rl.allowed) {
        return { ok: false, response: rateLimitResponse(rl.retryAfterSeconds) };
      }

      return { ok: true, userId: dbKey.userId };
    }
  } catch (error) {
    console.error("Database error during API key lookup:", error);
  }

  // 2. Fallback to optional single-user env var (if configured)
  const configuredKey = process.env.JOBTRACK_API_KEY?.trim();
  const configuredUserId = process.env.JOBTRACK_AGENT_USER_ID?.trim();

  if (configuredKey && configuredUserId && safeCompare(providedKey, configuredKey)) {
    const user = await prisma.user.findUnique({
      where: { id: configuredUserId },
      select: { id: true },
    });

    if (user) {
      return { ok: true, userId: user.id };
    }
  }

  return {
    ok: false,
    response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  };
}
