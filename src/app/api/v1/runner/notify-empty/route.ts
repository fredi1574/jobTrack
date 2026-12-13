import { sendPhoneNotification } from "@/lib/notifications";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const notifyEmptySchema = z.object({
  userId: z.string().trim().min(1),
  totalRaw: z.number().int().min(0),
  freshCount: z.number().int().min(0),
  minFitScore: z.number().int().min(0).max(100),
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

  const parsed = notifyEmptySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { userId, totalRaw, freshCount, minFitScore } = parsed.data;
  const result = await sendPhoneNotification(
    {
      title: "JobTrack Search Complete — 0 new matches",
      message: `Checked ${totalRaw} openings (${freshCount} new after deduplication) with minimum score ${minFitScore}/100.\nNo new high-fit roles matched this run.`,
    },
    userId,
  );

  return NextResponse.json({ sent: result.sent });
}
