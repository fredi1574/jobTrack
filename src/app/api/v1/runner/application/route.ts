import { applicationsTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { recordStatusTransition } from "@/lib/status-history";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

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
}

export async function POST(request: NextRequest) {
  const auth = authenticateRunnerRequest(request);
  if (!auth.ok) return auth.response;

  let body: {
    applicationId?: string;
    userId?: string;
    outcome?: "submitted" | "dry_run" | "blocked_captcha" | "failed";
    message?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { applicationId, userId, outcome, message } = body;
  if (!applicationId || !userId || !outcome) {
    return NextResponse.json(
      { error: "applicationId, userId, and outcome are required." },
      { status: 400 },
    );
  }

  const application = await prisma.application.findFirst({
    where: { id: applicationId, UserId: userId },
    select: { id: true, status: true, notes: true },
  });

  if (!application) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (outcome === "submitted" && application.status !== "Applied") {
    await prisma.application.update({
      where: { id: application.id },
      data: {
        status: "Applied",
        lastStatusChangeDate: new Date(),
      },
    });
    await recordStatusTransition(application.id, application.status, "Applied");
    revalidateTag(applicationsTag(userId));
  } else if (message) {
    const stamp = `[Auto-Apply ${outcome}] ${message}`;
    const updatedNotes = application.notes
      ? `${application.notes}\n\n${stamp}`
      : stamp;
    await prisma.application.update({
      where: { id: application.id },
      data: { notes: updatedNotes },
    });
    revalidateTag(applicationsTag(userId));
  }

  return NextResponse.json({ ok: true });
}
