import { applicationsTag } from "@/lib/cache-tags";
import {
  buildJobAlertButtons,
  sendPhoneNotification,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { recordStatusTransition } from "@/lib/status-history";
import { ensureUrlProtocol } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const dispatchJobSchema = z.object({
  userId: z.string().trim().min(1),
  company: z.string().trim().min(1).max(200),
  position: z.string().trim().min(1).max(200),
  location: z.string().trim().min(1).max(200),
  url: z.string().trim().max(2000).optional().nullable(),
  resumeUrl: z.string().trim().max(2000).optional().nullable(),
  jobSource: z.string().trim().max(200).optional().nullable(),
  notes: z.string().trim().max(10000).optional().nullable(),
  fitScore: z.number().int().min(0).max(100),
  track: z.string().trim().max(40).optional().default("fullstack"),
  whyFit: z.string().trim().max(1500).optional().default(""),
  notify: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  const auth = authenticateRunnerRequest(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = dispatchJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const sanitizedUrl = data.url ? ensureUrlProtocol(data.url) : null;
  const sanitizedResumeUrl = data.resumeUrl
    ? ensureUrlProtocol(data.resumeUrl)
    : null;

  try {
    // Duplicate check for this user
    const existing = await prisma.application.findFirst({
      where: {
        UserId: data.userId,
        OR: [
          ...(sanitizedUrl ? [{ url: sanitizedUrl }] : []),
          {
            company: { equals: data.company, mode: "insensitive" },
            position: { equals: data.position, mode: "insensitive" },
          },
        ],
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json({
        created: false,
        duplicate: true,
        applicationId: existing.id,
      });
    }

    const created = await prisma.application.create({
      data: {
        UserId: data.userId,
        company: data.company,
        position: data.position,
        location: data.location,
        status: "To Apply",
        url: sanitizedUrl,
        resumeUrl: sanitizedResumeUrl,
        jobSource: data.jobSource || "AI Agent",
        notes: data.notes || null,
      },
      select: { id: true },
    });

    await recordStatusTransition(created.id, null, "To Apply");
    revalidateTag(applicationsTag(data.userId));

    let notificationSent = false;
    if (data.notify) {
      const details = [
        `📍 ${data.location}`,
        `🎯 Match: ${data.fitScore}/100 (${data.track.toUpperCase()})`,
      ];
      if (data.whyFit) {
        details.push("", data.whyFit);
      }

      const notifResult = await sendPhoneNotification(
        {
          title: `${data.company} — ${data.position}`,
          message: details.join("\n"),
          inlineButtons: buildJobAlertButtons({
            applicationId: created.id,
            jobUrl: sanitizedUrl,
            resumeUrl: sanitizedResumeUrl,
          }),
        },
        data.userId,
      );
      notificationSent = notifResult.sent;
    }

    return NextResponse.json(
      {
        created: true,
        applicationId: created.id,
        notificationSent,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/v1/runner/dispatch-job error:", error);
    return NextResponse.json(
      { error: "Failed to dispatch job." },
      { status: 500 },
    );
  }
}
