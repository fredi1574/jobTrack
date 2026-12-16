import { prisma } from "@/lib/prisma";
import {
  getDaysSinceUpdate,
  STALE_STATUSES,
  STALE_THRESHOLD_DAYS,
} from "@/lib/stale-applications";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  html: string,
): Promise<boolean> {
  const res = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    },
  );
  return res.ok;
}

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) {
    return NextResponse.json(
      { ok: false, message: "TELEGRAM_BOT_TOKEN is not configured." },
      { status: 200 },
    );
  }

  const now = new Date();
  const cutoff = new Date(
    now.getTime() - STALE_THRESHOLD_DAYS * 24 * 60 * 60 * 1000,
  );

  try {
    const staleApps = await prisma.application.findMany({
      where: {
        status: { in: [...STALE_STATUSES] },
        OR: [
          { lastStatusChangeDate: { lte: cutoff } },
          { lastStatusChangeDate: null, appliedAt: { lte: cutoff } },
        ],
        AND: [
          {
            OR: [
              { lastRemindedAt: null },
              { lastRemindedAt: { lte: cutoff } },
            ],
          },
        ],
        User: {
          telegramChatId: { not: null },
        },
      },
      select: {
        id: true,
        UserId: true,
        company: true,
        position: true,
        status: true,
        appliedAt: true,
        lastStatusChangeDate: true,
        User: {
          select: {
            telegramChatId: true,
          },
        },
      },
      orderBy: { lastStatusChangeDate: "asc" },
      take: 200,
    });

    const byUser = new Map<
      string,
      { chatId: string; apps: typeof staleApps }
    >();
    for (const app of staleApps) {
      const chatId = app.User.telegramChatId;
      if (!chatId) continue;
      const existing = byUser.get(app.UserId);
      if (existing) {
        existing.apps.push(app);
      } else {
        byUser.set(app.UserId, { chatId, apps: [app] });
      }
    }

    const appUrl = (
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      ""
    ).replace(/\/$/, "");

    let usersNotified = 0;
    const remindedAppIds: string[] = [];

    for (const { chatId, apps } of byUser.values()) {
      const top = apps.slice(0, 5);
      const lines = top.map((app) => {
        const days = getDaysSinceUpdate(app, now);
        return `• <b>${escapeHtml(app.company)}</b> — ${escapeHtml(app.position)} (<i>${escapeHtml(app.status)}</i>, ${days}d)`;
      });
      const extra =
        apps.length > 5 ? `\n…and ${apps.length - 5} more waiting.` : "";
      const footer = appUrl
        ? `\n\n<a href="${appUrl}">Open jobTrack →</a>`
        : "";

      const msg =
        `⏰ <b>Follow-Up Reminder</b>\n` +
        `These applications haven't moved in ${STALE_THRESHOLD_DAYS}+ days:\n\n` +
        lines.join("\n") +
        extra +
        footer;

      const ok = await sendTelegramMessage(botToken, chatId, msg);
      if (ok) {
        usersNotified += 1;
        for (const app of apps) {
          remindedAppIds.push(app.id);
        }
      }
    }

    if (remindedAppIds.length > 0) {
      await prisma.application.updateMany({
        where: { id: { in: remindedAppIds } },
        data: { lastRemindedAt: now },
      });
    }

    metric("reminders.stale_sent", usersNotified, { outcome: "success" });
    return NextResponse.json({
      ok: true,
      usersNotified,
      applicationsReminded: remindedAppIds.length,
    });
  } catch (error) {
    console.error("Stale reminders cron error:", error);
    metric("reminders.stale_sent", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Failed to process stale reminders." },
      { status: 500 },
    );
  } finally {
    metric("reminders.duration_ms", performance.now() - startedAt);
  }
}
