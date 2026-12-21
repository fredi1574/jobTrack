import "server-only";

import { detectSupportedAts } from "@/lib/ats";
import { triggerAutoApplyWorkflow } from "@/lib/auto-apply-trigger";
import { safeDeleteBlob } from "@/lib/blob";
import { applicationsTag } from "@/lib/cache-tags";
import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  escapeTelegramHtml,
  type TelegramInlineButton,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { recordStatusTransition } from "@/lib/status-history";
import { ensureUrlProtocol } from "@/lib/utils";
import { revalidateTag } from "next/cache";
import { getTelegramAppUrl, requireLinkedUserForCallback } from "../helpers";
import { formatTodayUtc } from "../menus";

export async function handleAutoApplyCallback(
  callbackId: string,
  chatId: string,
  applicationId: string,
): Promise<void> {
  const userId = await requireLinkedUserForCallback(callbackId, chatId);
  if (!userId) return;

  const app = await prisma.application.findFirst({
    where: { id: applicationId, UserId: userId },
    select: { id: true, url: true, company: true },
  });
  if (!app) {
    await answerTelegramCallbackQuery(callbackId, "Application not found.", true);
    return;
  }
  if (!detectSupportedAts(app.url)) {
    await answerTelegramCallbackQuery(
      callbackId,
      "Auto-Apply is only available for Greenhouse, Lever, and Ashby links.",
      true,
    );
    return;
  }
  const result = await triggerAutoApplyWorkflow({
    applicationId: app.id,
    userId,
  });
  await answerTelegramCallbackQuery(
    callbackId,
    result.ok
      ? `🤖 Auto-Apply started for ${app.company}!`
      : result.error || "Could not start Auto-Apply.",
    !result.ok,
  );
}

export async function handleJobAlertCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  action: "apply" | "save" | "skip",
  applicationId: string,
): Promise<void> {
  const userId = await requireLinkedUserForCallback(callbackId, chatId);
  if (!userId) return;

  const app = await prisma.application.findFirst({
    where: { id: applicationId, UserId: userId },
    select: {
      id: true,
      company: true,
      position: true,
      location: true,
      status: true,
      url: true,
      resumeUrl: true,
    },
  });

  if (!app) {
    await answerTelegramCallbackQuery(
      callbackId,
      "This application is no longer in JobTrack.",
    );
    await editTelegramMessage(
      chatId,
      messageId,
      "<i>This application was already removed from JobTrack.</i>",
      [],
    );
    return;
  }

  const safeJobUrl = ensureUrlProtocol(app.url);
  const safeResumeUrl = ensureUrlProtocol(app.resumeUrl);
  const linkRow: TelegramInlineButton[] = [];
  if (safeJobUrl) linkRow.push({ text: "🔗 Open Job", url: safeJobUrl });
  if (safeResumeUrl) {
    linkRow.push({ text: "📄 Tailored CV", url: safeResumeUrl });
  }
  const locationSuffix = app.location ? ` (${app.location})` : "";

  if (action === "apply") {
    await prisma.application.update({
      where: { id: app.id },
      data: {
        status: "Applied",
        appliedAt: new Date(),
        lastStatusChangeDate: new Date(),
      },
    });
    await recordStatusTransition(app.id, app.status, "Applied");
    revalidateTag(applicationsTag(userId));

    await answerTelegramCallbackQuery(callbackId, "✅ Marked as Applied!");
    await editTelegramMessage(
      chatId,
      messageId,
      [
        `<b>✅ Applied — ${escapeTelegramHtml(app.company)}</b>`,
        `${escapeTelegramHtml(app.position)}${escapeTelegramHtml(locationSuffix)}`,
        `Updated in JobTrack on ${formatTodayUtc()}.`,
      ].join("\n"),
      linkRow.length > 0 ? [linkRow] : [],
    );
    return;
  }

  if (action === "save") {
    await prisma.application.update({
      where: { id: app.id },
      data: {
        status: "To Apply",
        pinned: true,
        lastStatusChangeDate: new Date(),
      },
    });
    await recordStatusTransition(app.id, app.status, "To Apply");
    revalidateTag(applicationsTag(userId));

    await answerTelegramCallbackQuery(
      callbackId,
      "📌 Saved & pinned in JobTrack!",
    );

    const actionRow: TelegramInlineButton[] = [
      { text: "🖥️ Open in JobTrack", url: getTelegramAppUrl() },
      { text: "✅ Mark Applied", callback_data: `apply:${app.id}` },
    ];

    await editTelegramMessage(
      chatId,
      messageId,
      [
        `<b>📌 Saved for Later — ${escapeTelegramHtml(app.company)}</b>`,
        `${escapeTelegramHtml(app.position)}${escapeTelegramHtml(locationSuffix)}`,
        `Pinned under "To Apply" in JobTrack so you can apply later from the site.`,
      ].join("\n"),
      linkRow.length > 0 ? [linkRow, actionRow] : [actionRow],
    );
    return;
  }

  const deleted = await prisma.application.deleteMany({
    where: { id: app.id, UserId: userId },
  });
  if (deleted.count > 0) {
    await safeDeleteBlob(app.resumeUrl);
    revalidateTag(applicationsTag(userId));
  }

  await answerTelegramCallbackQuery(callbackId, "❌ Removed from JobTrack.");
  await editTelegramMessage(
    chatId,
    messageId,
    [
      `<b>❌ Skipped — ${escapeTelegramHtml(app.company)}</b>`,
      escapeTelegramHtml(app.position),
      `Removed from your "To Apply" list.`,
    ].join("\n"),
    [],
  );
}
