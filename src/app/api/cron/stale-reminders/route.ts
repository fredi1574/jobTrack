import { prisma } from "@/lib/prisma";
import {
  getDaysSinceUpdate,
  STALE_STATUSES,
  STALE_THRESHOLD_DAYS,
} from "@/lib/stale-applications";
import { metric } from "@vercel/functions";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function timingSafeBearerMatch(
  authHeader: string | null,
  secret: string | undefined,
): boolean {
  if (!authHeader || !secret) return false;
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  html: string,
): Promise<{ ok: boolean; permanentFailure: boolean }> {
  try {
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
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (res.ok) return { ok: true, permanentFailure: false };
    // 400 (chat not found) or 403 (bot blocked by user) will keep failing every run
    return {
      ok: false,
      permanentFailure: res.status === 400 || res.status === 403,
    };
  } catch (err) {
    console.warn(`Stale reminder Telegram send failed for chat ${chatId}:`, err);
    return { ok: false, permanentFailure: false };
  }
}

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (!timingSafeBearerMatch(authHeader, cronSecret)) {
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
    // Also prune expired/used password reset tokens during the daily cron
    await prisma.passwordResetToken
      .deleteMany({
        where: {
          OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }],
        },
      })
      .catch(() => {});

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
          AND: [
            { telegramChatId: { not: null } },
            { telegramChatId: { not: "" } },
          ],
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
      const chatId = app.User.telegramChatId?.trim();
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
    let applicationsReminded = 0;

    for (const { chatId, apps } of byUser.values()) {
      const top = apps.slice(0, 5);
      const lines = top.map((app) => {
        const days = getDaysSinceUpdate(app, now);
        return `• <b>${escapeHtml(app.company)}</b> — ${escapeHtml(app.position)} (<i>${escapeHtml(app.status)}</i>, ${days}d)`;
      });
      const extra =
        apps.length > 5 ? `\n…and ${apps.length - 5} more waiting.` : "";
      const footer = appUrl
        ? `\n\n<a href="${escapeHtml(appUrl)}">Open jobTrack →</a>`
        : "";

      const msg =
        `⏰ <b>Follow-Up Reminder</b>\n` +
        `These applications haven't moved in ${STALE_THRESHOLD_DAYS}+ days:\n\n` +
        lines.join("\n") +
        extra +
        footer;

      const sendResult = await sendTelegramMessage(botToken, chatId, msg);
      if (sendResult.ok || sendResult.permanentFailure) {
        // Persist per-user immediately so a later failure never causes duplicate spam,
        // and permanent failures (blocked bot / invalid chat) don't starve other users' slots.
        const ids = apps.map((a) => a.id);
        await prisma.application.updateMany({
          where: { id: { in: ids } },
          data: { lastRemindedAt: now },
        });
        if (sendResult.ok) {
          usersNotified += 1;
          applicationsReminded += ids.length;
        }
      }
    }

    metric("reminders.stale_sent", usersNotified, { outcome: "success" });
    return NextResponse.json({
      ok: true,
      usersNotified,
      applicationsReminded,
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
