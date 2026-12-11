import { authenticateAgentRequest } from "@/lib/api-auth";
import {
  buildJobAlertButtons,
  sendPhoneNotification,
} from "@/lib/notifications";
import { ensureUrlProtocol } from "@/lib/utils";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const notifySchema = z.object({
  title: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(3000),
  url: z.string().trim().max(2000).optional().nullable(),
  applicationId: z.string().trim().min(1).max(100).optional().nullable(),
  jobUrl: z.string().trim().max(2000).optional().nullable(),
  resumeUrl: z.string().trim().max(2000).optional().nullable(),
});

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

  const parsed = notifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const sanitizedUrl = parsed.data.url
    ? ensureUrlProtocol(parsed.data.url)
    : null;
  const sanitizedJobUrl = parsed.data.jobUrl
    ? ensureUrlProtocol(parsed.data.jobUrl)
    : null;
  const sanitizedResumeUrl = parsed.data.resumeUrl
    ? ensureUrlProtocol(parsed.data.resumeUrl)
    : null;

  const inlineButtons = parsed.data.applicationId
    ? buildJobAlertButtons({
        applicationId: parsed.data.applicationId,
        jobUrl: sanitizedJobUrl,
        resumeUrl: sanitizedResumeUrl,
      })
    : undefined;

  const result = await sendPhoneNotification(
    {
      title: parsed.data.title,
      message: parsed.data.message,
      url: sanitizedUrl,
      inlineButtons,
    },
    auth.userId,
  );

  if (!result.sent && result.errors.length === 0) {
    return NextResponse.json(
      {
        sent: false,
        message:
          "Telegram notifications are not configured. Set TELEGRAM_BOT_TOKEN on the server and save your Telegram Chat ID in /settings.",
      },
      { status: 200 },
    );
  }

  return NextResponse.json(result, {
    status: result.sent ? 200 : 502,
  });
}
