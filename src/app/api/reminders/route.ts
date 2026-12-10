import { google } from "googleapis";
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token?.id || !token.accessToken) {
    return NextResponse.json(
      { message: "Unauthorized or missing Google Calendar access token." },
      { status: 401 },
    );
  }

  let body: {
    summary?: string;
    description?: string;
    startDateTime?: string;
    endDateTime?: string;
    timeZone?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request payload." },
      { status: 400 },
    );
  }

  const { summary, description, startDateTime, endDateTime, timeZone } = body;

  if (!summary || !startDateTime || !endDateTime) {
    return NextResponse.json(
      { message: "Missing required event details." },
      { status: 400 },
    );
  }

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
        timeZone: timeZone || "UTC",
      },
      end: {
        dateTime: endDateTime,
        timeZone: timeZone || "UTC",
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
