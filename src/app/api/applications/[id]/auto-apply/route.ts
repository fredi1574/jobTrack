import { detectSupportedAts } from "@/lib/ats";
import { getServerAuthSession } from "@/lib/auth";
import { triggerAutoApplyWorkflow } from "@/lib/auto-apply-trigger";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`auto-apply:${session.user.id}`, {
    limit: 15,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  const { id } = await context.params;
  let dryRun = false;
  try {
    const body = await request.json();
    dryRun = Boolean(body?.dryRun);
  } catch {
    // Optional JSON body
  }

  const application = await prisma.application.findFirst({
    where: { id, UserId: session.user.id },
    select: { id: true, url: true, company: true, position: true },
  });

  if (!application) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404 },
    );
  }

  const ats = detectSupportedAts(application.url);
  if (!ats) {
    return NextResponse.json(
      {
        error:
          "Auto-Apply currently supports Greenhouse, Lever, and Ashby job URLs.",
      },
      { status: 400 },
    );
  }

  const result = await triggerAutoApplyWorkflow({
    applicationId: application.id,
    userId: session.user.id,
    dryRun,
  });

  metric("applications.auto_apply", 1, {
    outcome: result.ok ? "dispatched" : "error",
    ats,
  });

  return NextResponse.json(
    result.ok
      ? { ok: true, message: result.message, ats }
      : { ok: false, error: result.error },
    { status: result.status },
  );
}
