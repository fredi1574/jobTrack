import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { google } from "googleapis";
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const reminderSchema = z
  .object({
    summary: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    startDateTime: z.string().datetime({ offset: true }),
    endDateTime: z.string().datetime({ offset: true }),
    timeZone: z.string().trim().min(1).max(100).optional().default("UTC"),
  })
  .refine(
    (data) => new Date(data.endDateTime) > new Date(data.startDateTime),
    { message: "End time must be after start time." },
  );

async function getSessionTokenWithFallback(req: NextRequest) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return null;

  const hasSecureCookie =
    req.cookies.has("__Secure-next-auth.session-token") ||
    req.cookies.has("__Secure-next-auth.session-token.0");

  const primary = await getToken({
    req,
    secret,
    secureCookie: hasSecureCookie,
  });
  if (primary) return primary;

  return getToken({
    req,
    secret,
    secureCookie: !hasSecureCookie,
  });
}

export async function POST(req: NextRequest) {
  const token = await getSessionTokenWithFallback(req);

  if (!token?.id || !token.accessToken) {
    return NextResponse.json(
      { message: "Unauthorized or missing Google Calendar access token." },
      { status: 401 },
    );
  }

  const rl = await checkRateLimit(`reminders:${token.id}`, {
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request payload." },
      { status: 400 },
    );
  }

  const parsed = reminderSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        message:
          parsed.error.issues[0]?.message || "Invalid event details provided.",
      },
      { status: 400 },
    );
  }

  const { summary, description, startDateTime, endDateTime, timeZone } =
    parsed.data;

  try {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
    );

    oauth2Client.setCredentials({
      access_token: token.accessToken,
      refresh_token: token.refreshToken,
    });

    const calendar = google.calendar({ version: "v3", auth: oauth2Client });

    const event = {
      summary,
      description,
      start: {
        dateTime: startDateTime,
        timeZone,
      },
      end: {
        dateTime: endDateTime,
        timeZone,
      },
    };

    const response = await calendar.events.insert({
      calendarId: "primary",
      requestBody: event,
    });

    return NextResponse.json(response.data);
  } catch (error) {
    console.error("Error creating calendar event:", error);
    return NextResponse.json(
      { message: "Failed to create calendar event." },
      { status: 500 },
    );
  }
}
