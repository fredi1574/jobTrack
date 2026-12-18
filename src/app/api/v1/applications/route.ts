import { authenticateAgentRequest } from "@/lib/api-auth";
import { applicationsTag } from "@/lib/cache-tags";
import { formatSalary } from "@/lib/currency";
import { sendPhoneNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { recordStatusTransition } from "@/lib/status-history";
import { ensureUrlProtocol } from "@/lib/utils";
import { applicationStatusSchema } from "@/lib/validations";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createAgentApplicationSchema = z.object({
  company: z.string().trim().min(1).max(200),
  position: z.string().trim().min(1).max(200),
  location: z.string().trim().min(1).max(200).default("Remote"),
  status: applicationStatusSchema.default("To Apply"),
  url: z.string().trim().max(2000).optional().nullable(),
  resumeUrl: z.string().trim().max(2000).optional().nullable(),
  notes: z.string().trim().max(10000).optional().nullable(),
  jobSource: z.string().trim().max(200).optional().nullable(),
  salary: z.number().int().positive().max(2_147_483_647).optional().nullable(),
  appliedAt: z.string().datetime().optional(),
  interviewDate: z.string().datetime().optional().nullable(),
  pinned: z.boolean().optional().default(false),
  skipIfDuplicate: z.boolean().optional().default(true),
  notify: z.boolean().optional().default(false),
});

export async function GET(request: NextRequest) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status")?.trim();
  const company = searchParams.get("company")?.trim();
  const url = searchParams.get("url")?.trim();
  const q = searchParams.get("q")?.trim();
  const limitParam = Number(searchParams.get("limit") || "100");
  const take = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 500)
    : 100;

  const where: Prisma.ApplicationWhereInput = {
    UserId: auth.userId,
    ...(status ? { status } : {}),
    ...(company
      ? { company: { contains: company, mode: "insensitive" } }
      : {}),
    ...(url ? { url: ensureUrlProtocol(url) ?? url } : {}),
    ...(q
      ? {
          OR: [
            { company: { contains: q, mode: "insensitive" } },
            { position: { contains: q, mode: "insensitive" } },
            { location: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  try {
    const applications = await prisma.application.findMany({
      where,
      orderBy: [{ pinned: "desc" }, { appliedAt: "desc" }],
      take,
    });
    return NextResponse.json({
      count: applications.length,
      applications,
    });
  } catch (error) {
    console.error("GET /api/v1/applications error:", error);
    return NextResponse.json(
      { error: "Failed to fetch applications." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authenticateAgentRequest(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = createAgentApplicationSchema.safeParse(body);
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
  if (data.url && !sanitizedUrl) {
    return NextResponse.json(
      { error: "Invalid http(s) URL provided." },
      { status: 400 },
    );
  }

  const sanitizedResumeUrl = data.resumeUrl
    ? ensureUrlProtocol(data.resumeUrl)
    : null;
  if (data.resumeUrl && !sanitizedResumeUrl) {
    return NextResponse.json(
      { error: "Invalid http(s) resumeUrl provided." },
      { status: 400 },
    );
  }

  try {
    // Deduplicate by exact URL or (company + position) for this user
    if (data.skipIfDuplicate) {
      const existing = await prisma.application.findFirst({
        where: {
          UserId: auth.userId,
          OR: [
            ...(sanitizedUrl ? [{ url: sanitizedUrl }] : []),
            {
              company: { equals: data.company, mode: "insensitive" },
              position: { equals: data.position, mode: "insensitive" },
            },
          ],
        },
      });

      if (existing) {
        return NextResponse.json(
          {
            created: false,
            duplicate: true,
            application: existing,
          },
          { status: 200 },
        );
      }
    }

    const application = await prisma.application.create({
      data: {
        UserId: auth.userId,
        company: data.company,
        position: data.position,
        location: data.location,
        status: data.status,
        url: sanitizedUrl,
        resumeUrl: sanitizedResumeUrl,
        notes: data.notes || null,
        jobSource: data.jobSource || "AI Agent",
        salary: data.salary ?? null,
        appliedAt: data.appliedAt ? new Date(data.appliedAt) : new Date(),
        interviewDate:
          data.status === "Interview" && data.interviewDate
            ? new Date(data.interviewDate)
            : null,
        pinned: data.pinned,
      },
    });

    await recordStatusTransition(application.id, null, data.status);
    revalidateTag(applicationsTag(auth.userId));

    let notification = null;
    if (data.notify) {
      const user = data.salary
        ? await prisma.user.findUnique({
            where: { id: auth.userId },
            select: { currency: true },
          })
        : null;
      notification = await sendPhoneNotification(
        {
          title: `JobTrack: ${data.status} — ${data.company}`,
          message: `${data.position} (${data.location})${data.salary ? ` • ${formatSalary(data.salary, user?.currency)}` : ""}`,
          url: sanitizedUrl,
        },
        auth.userId,
      );
    }

    return NextResponse.json(
      { created: true, duplicate: false, application, notification },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/v1/applications error:", error);
    return NextResponse.json(
      { error: "Failed to create application." },
      { status: 500 },
    );
  }
}
