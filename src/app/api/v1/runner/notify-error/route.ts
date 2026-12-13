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
      "Please update it with a valid Google AI Studio key in JobTrack → Settings → Gemini API Key."
    );
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return (
      "Google's AI model is temporarily busy due to high demand.\n" +
      "This usually clears up within a few minutes — try /search again shortly, or wait for the next scheduled run."
    );
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return (
      "Your Gemini API quota or rate limit was reached during this search.\n" +
      "Please wait a few minutes and try /search again."
    );
  }
  if (/500|502|504|timeout|AbortError|ECONNRESET|fetch failed/i.test(raw)) {
    return (
      "A temporary network or server issue interrupted the search.\n" +
      "Please try /search again in a few minutes."
    );
  }

  // Extract a clean message if the error embeds a JSON payload
  const jsonStart = raw.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { message?: string };
        message?: string;
      };
      const extracted = parsed?.error?.message || parsed?.message;
      if (extracted) {
        return `Something went wrong during the search: ${extracted}`;
      }
    } catch {
      // Fall through to plain-text formatting
    }
  }

  const singleLine = raw.replace(/\s+/g, " ").trim();
  const trimmed =
    singleLine.length > 240 ? `${singleLine.slice(0, 237)}...` : singleLine;
  return `Something went wrong during the search: ${trimmed}`;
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
