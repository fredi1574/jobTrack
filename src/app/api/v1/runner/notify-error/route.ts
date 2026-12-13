import { sendPhoneNotification } from "@/lib/notifications";
import { authenticateRunnerRequest } from "@/lib/runner-auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const notifyErrorSchema = z.object({
  userId: z.string().trim().min(1),
  errorMessage: z.string().trim().min(1).max(2000),
});

function formatFriendlyError(raw: string): string {
  if (/API_KEY_INVALID|API key not valid/i.test(raw)) {
    return (
      "Your Gemini API key was rejected by Google AI Studio.\n" +
      "Please add a valid Google AI Studio key (starts with AIza...) in JobTrack → Settings → Gemini API Key."
    );
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return (
      "Your Gemini API quota or rate limit was exceeded during this search.\n" +
      "Please wait a few minutes and try again."
    );
  }
  const singleLine = raw.replace(/\s+/g, " ").trim();
  return singleLine.length > 300
    ? `${singleLine.slice(0, 297)}...`
    : singleLine;
}

export async function POST(request: NextRequest) {
  const auth = authenticateRunnerRequest(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = notifyErrorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { userId, errorMessage } = parsed.data;
  const result = await sendPhoneNotification(
    {
      title: "⚠️ JobTrack Search Failed",
      message: formatFriendlyError(errorMessage),
    },
    userId,
  );

  return NextResponse.json({ sent: result.sent });
}
