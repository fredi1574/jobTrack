import { authenticateAgentRequest } from "@/lib/api-auth";
import { safeDeleteBlob } from "@/lib/blob";
import { applicationsTag } from "@/lib/cache-tags";
import { sendPhoneNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { recordStatusTransition } from "@/lib/status-history";
import { ensureUrlProtocol } from "@/lib/utils";
import { applicationStatusSchema } from "@/lib/validations";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const patchAgentApplicationSchema = z.object({
  company: z.string().trim().min(1).max(200).optional(),
  position: z.string().trim().min(1).max(200).optional(),
  location: z.string().trim().min(1).max(200).optional(),
  status: applicationStatusSchema.optional(),
  url: z.string().trim().max(2000).optional().nullable(),
  notes: z.string().trim().max(10000).optional().nullable(),
  appendNote: z.string().trim().min(1).max(4000).optional(),
  jobSource: z.string().trim().max(200).optional().nullable(),
  salary: z.number().int().positive().max(2_147_483_647).optional().nullable(),
  interviewDate: z.string().datetime().optional().nullable(),
  pinned: z.boolean().optional(),
  notify: z.boolean().optional().default(false),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const application = await prisma.application.findFirst({
      where: { id, UserId: auth.userId },
    });

    if (!application) {
      return NextResponse.json(
        { error: "Application not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ application });
  } catch (error) {
    console.error("GET /api/v1/applications/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch application." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = patchAgentApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  let existing;
  try {
    existing = await prisma.application.findFirst({
      where: { id, UserId: auth.userId },
    });
  } catch (error) {
    console.error("PATCH /api/v1/applications/[id] lookup error:", error);
    return NextResponse.json(
      { error: "Failed to load application." },
      { status: 500 },
    );
  }

  if (!existing) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404 },
    );
  }

  const data = parsed.data;
  const updateData: Prisma.ApplicationUpdateInput = {};

  if (data.company !== undefined) updateData.company = data.company;
  if (data.position !== undefined) updateData.position = data.position;
  if (data.location !== undefined) updateData.location = data.location;
  if (data.jobSource !== undefined) updateData.jobSource = data.jobSource;
  if (data.salary !== undefined) updateData.salary = data.salary;
  if (data.pinned !== undefined) updateData.pinned = data.pinned;

  if (data.url !== undefined) {
    const sanitized = data.url ? ensureUrlProtocol(data.url) : null;
    if (data.url && !sanitized) {
      return NextResponse.json(
        { error: "Invalid http(s) URL provided." },
        { status: 400 },
      );
    }
    updateData.url = sanitized;
  }

  if (data.notes !== undefined) {
    updateData.notes = data.notes;
  } else if (data.appendNote) {
    const combined = existing.notes
      ? `${existing.notes}\n\n${data.appendNote}`
      : data.appendNote;
    updateData.notes = combined.slice(0, 10_000);
  }

  if (data.status !== undefined) {
    updateData.status = data.status;
    if (data.status !== existing.status) {
      updateData.lastStatusChangeDate = new Date();
      if (data.status !== "Interview" && data.interviewDate === undefined) {
        updateData.interviewDate = null;
      }
    }
  }

  if (data.interviewDate !== undefined) {
    updateData.interviewDate = data.interviewDate
      ? new Date(data.interviewDate)
      : null;
  }

  try {
    const application = await prisma.application.update({
      where: { id: existing.id },
      data: updateData,
    });

    if (data.status !== undefined && data.status !== existing.status) {
      await recordStatusTransition(existing.id, existing.status, data.status);
    }

    revalidateTag(applicationsTag(auth.userId));

    let notification = null;
    if (data.notify) {
      notification = await sendPhoneNotification(
        {
          title: `JobTrack Updated: ${application.company}`,
          message: `${application.position} is now "${application.status}".`,
          url: application.url,
        },
        auth.userId,
      );
    }

    return NextResponse.json({ application, notification });
  } catch (error) {
    console.error("PATCH /api/v1/applications/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update application." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const existing = await prisma.application.findFirst({
      where: { id, UserId: auth.userId },
      select: { id: true, resumeUrl: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Application not found." },
        { status: 404 },
      );
    }

    const deleted = await prisma.application.deleteMany({
      where: { id: existing.id, UserId: auth.userId },
    });
    if (deleted.count > 0) {
      await safeDeleteBlob(existing.resumeUrl);
      revalidateTag(applicationsTag(auth.userId));
    }
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("DELETE /api/v1/applications/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete application." },
      { status: 500 },
    );
  }
}
