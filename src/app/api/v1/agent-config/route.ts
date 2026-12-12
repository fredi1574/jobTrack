import { authenticateAgentRequest } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { normalizeResumePreferences } from "@/lib/resume-preferences";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: {
      agentMinFitScore: true,
      resumePreferences: true,
    },
  });

  return NextResponse.json({
    minFitScore: user?.agentMinFitScore ?? 70,
    resumePreferences: normalizeResumePreferences(user?.resumePreferences),
  });
}
