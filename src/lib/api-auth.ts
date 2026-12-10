import "server-only";

import { prisma } from "@/lib/prisma";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export type AgentAuthResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authenticates machine-to-machine agent requests using
 * `Authorization: Bearer <JOBTRACK_API_KEY>` and resolves `JOBTRACK_AGENT_USER_ID`.
 */
export async function authenticateAgentRequest(
  request: NextRequest,
): Promise<AgentAuthResult> {
  const configuredKey = process.env.JOBTRACK_API_KEY?.trim();
  const configuredUserId = process.env.JOBTRACK_AGENT_USER_ID?.trim();

  if (!configuredKey || !configuredUserId) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Agent API is not configured. Set JOBTRACK_API_KEY and JOBTRACK_AGENT_USER_ID in your environment.",
        },
        { status: 503 },
      ),
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const providedKey = match?.[1]?.trim();

  if (!providedKey || !safeCompare(providedKey, configuredKey)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: configuredUserId },
    select: { id: true },
  });

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Configured JOBTRACK_AGENT_USER_ID does not exist." },
        { status: 500 },
      ),
    };
  }

  return { ok: true, userId: user.id };
}
