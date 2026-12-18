import { applicationsTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { recordStatusTransition } from "@/lib/status-history";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const runnerOutcomeSchema = z.object({
  applicationId: z.string().trim().min(1).max(100),
  userId: z.string().trim().min(1).max(100),
  outcome: z.enum([
    "submitted",
    "dry_run",
    "blocked_captcha",
    "needs_manual",
    "failed",
  ]),
  message: z.string().trim().max(1000).optional(),
});

export async function GET(request: NextRequest) {
  const auth = authenticateRunnerRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const applicationId = searchParams.get("applicationId")?.trim();
  const userId = searchParams.get("userId")?.trim();

  if (!applicationId || !userId) {
    return NextResponse.json(
      { error: "applicationId and userId are required." },
      { status: 400 },
    );
  }

  try {
    const [application, user] = await Promise.all([
      prisma.application.findFirst({
        where: { id: applicationId, UserId: userId },
        select: {
          id: true,
          company: true,
          position: true,
          url: true,
          status: true,
          resumeUrl: true,
          notes: true,
        },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          name: true,
          email: true,
          telegramChatId: true,
          masterResume: true,
        },
      }),
    ]);

    if (!application || !user) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ application, user });
  } catch (error) {
    console.error("Runner application GET error:", error);
    return NextResponse.json(
      { error: "Failed to load application." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = authenticateRunnerRequest(request);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = runnerOutcomeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "applicationId, userId, and valid outcome are required.",
      },
      { status: 400 },
    );
  }

  const { applicationId, userId, outcome, message } = parsed.data;

  try {
    const application = await prisma.application.findFirst({
      where: { id: applicationId, UserId: userId },
      select: { id: true, status: true, notes: true },
    });

    if (!application) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const now = new Date();
    const updatedNotes = message
      ? (application.notes
          ? `${application.notes}\n\n[Auto-Apply ${outcome}] ${message}`
          : `[Auto-Apply ${outcome}] ${message}`
        ).slice(0, 10_000)
      : application.notes;

    if (outcome === "submitted" && application.status !== "Applied") {
      await prisma.application.update({
        where: { id: application.id },
        data: {
          status: "Applied",
          appliedAt: now,
          lastStatusChangeDate: now,
          ...(message ? { notes: updatedNotes } : {}),
        },
      });
      await recordStatusTransition(
        application.id,
        application.status,
        "Applied",
      );
      revalidateTag(applicationsTag(userId));
    } else if (message) {
      await prisma.application.update({
        where: { id: application.id },
        data: { notes: updatedNotes },
      });
      revalidateTag(applicationsTag(userId));
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Runner application POST error:", error);
    return NextResponse.json(
      { error: "Failed to record auto-apply outcome." },
      { status: 500 },
    );
  }
}
