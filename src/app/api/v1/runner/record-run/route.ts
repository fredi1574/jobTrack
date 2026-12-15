import { settingsTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const recordRunSchema = z.object({
  userId: z.string().trim().min(1),
  trigger: z.enum(["scheduled", "manual"]).default("scheduled"),
  status: z.enum(["completed", "failed"]),
  totalRaw: z.number().int().min(0).default(0),
  freshCount: z.number().int().min(0).default(0),
  matchedCount: z.number().int().min(0).default(0),
  createdCount: z.number().int().min(0).default(0),
  minFitScore: z.number().int().min(0).max(100).default(70),
  errorMessage: z.string().trim().max(1000).optional().nullable(),
  startedAt: z.string().datetime().optional(),
  finishedAt: z.string().datetime().optional(),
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

  const parsed = recordRunSchema.safeParse(body);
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

  try {
    const run = await prisma.agentRun.create({
      data: {
        userId: data.userId,
        trigger: data.trigger,
        status: data.status,
        totalRaw: data.totalRaw,
        freshCount: data.freshCount,
        matchedCount: data.matchedCount,
        createdCount: data.createdCount,
        minFitScore: data.minFitScore,
        errorMessage: data.errorMessage || null,
        startedAt: data.startedAt ? new Date(data.startedAt) : new Date(),
        finishedAt: data.finishedAt ? new Date(data.finishedAt) : new Date(),
      },
      select: { id: true },
    });

    revalidateTag(settingsTag(data.userId));
    return NextResponse.json({ recorded: true, id: run.id }, { status: 201 });
  } catch (error) {
    console.error("POST /api/v1/runner/record-run error:", error);
    return NextResponse.json(
      { error: "Failed to record agent run." },
      { status: 500 },
    );
  }
}
