import "server-only";

import { detectSupportedAts } from "@/lib/ats";
import { triggerAutoApplyWorkflow } from "@/lib/auto-apply-trigger";
import { safeDeleteBlob } from "@/lib/blob";
import { applicationsTag, settingsTag } from "@/lib/cache-tags";
import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  escapeTelegramHtml,
  type TelegramInlineButton,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { recordStatusTransition } from "@/lib/status-history";
import { ensureUrlProtocol } from "@/lib/utils";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatSeniorityLabel,
  formatTrackLabel,
  formatWorkModeLabel,
  RESUME_TRACKS,
  SENIORITY_LEVELS,
  WORK_MODES,
  type ResumeTrack,
  type SeniorityLevel,
  type WorkMode,
} from "@/lib/resume-preferences";
import { revalidateTag } from "next/cache";
import {
  getUserResumePreferences,
  resolveUserIdByChatId,
  saveUserResumePreferences,
  type TelegramUpdate,
} from "./helpers";
import {
  buildFiltersMenuButtons,
  buildFiltersMenuMessage,
  buildMinScoreButtons,
  buildMinScoreMessage,
  buildResumeMenuButtons,
  buildResumeMenuMessage,
  buildResumeTrackButtons,
  buildSeniorityButtons,
  buildWorkModeButtons,
  formatTodayUtc,
} from "./menus";

const UNLINKED_ALERT =
  "Your Telegram Chat ID is not linked in JobTrack Settings.";

async function handleFiltersCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  action: string,
  payload: string,
): Promise<void> {
  const userId = await resolveUserIdByChatId(chatId);
  if (!userId) {
    await answerTelegramCallbackQuery(callbackId, UNLINKED_ALERT, true);
    return;
  }

  const current = await getUserResumePreferences(userId);

  if (action === "filters" && payload === "menu") {
    await answerTelegramCallbackQuery(callbackId, "Search filters menu");
    await editTelegramMessage(
      chatId,
      messageId,
      buildFiltersMenuMessage(current),
      buildFiltersMenuButtons(current),
    );
    return;
  }

  if (action === "filters" && payload === "seniority_menu") {
    await answerTelegramCallbackQuery(callbackId, "Toggle seniority levels");
    await editTelegramMessage(
      chatId,
      messageId,
      [
        "<b>🎓 Select Seniority Levels</b>",
        "",
        "Tap levels to toggle them on/off. Unselected higher/lower levels are automatically excluded.",
      ].join("\n"),
      buildSeniorityButtons(current.seniorityLevels),
    );
    return;
  }

  if (action === "filters_seniority") {
    const level = payload as SeniorityLevel;
    if (!SENIORITY_LEVELS.includes(level)) {
      await answerTelegramCallbackQuery(callbackId, "Unknown seniority level.");
      return;
    }
    const exists = current.seniorityLevels.includes(level);
    const nextLevels = exists
      ? current.seniorityLevels.filter((x) => x !== level)
      : [...current.seniorityLevels, level];
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      seniorityLevels: nextLevels,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      `${exists ? "Removed" : "Added"} ${formatSeniorityLabel(level)}`,
    );
    await editTelegramMessage(
      chatId,
      messageId,
      [
        "<b>🎓 Select Seniority Levels</b>",
        "",
        "Tap levels to toggle them on/off. Unselected higher/lower levels are automatically excluded.",
      ].join("\n"),
      buildSeniorityButtons(saved.seniorityLevels),
    );
    return;
  }

  if (action === "filters" && payload === "workmodes_menu") {
    await answerTelegramCallbackQuery(callbackId, "Toggle work modes");
    await editTelegramMessage(
      chatId,
      messageId,
      [
        "<b>🏢 Select Work Modes</b>",
        "",
        "Tap modes to toggle them on/off. Leave none selected to allow all modes.",
      ].join("\n"),
      buildWorkModeButtons(current.workModes),
    );
    return;
  }

  if (action === "filters_workmode") {
    const mode = payload as WorkMode;
    if (!WORK_MODES.includes(mode)) {
      await answerTelegramCallbackQuery(callbackId, "Unknown work mode.");
      return;
    }
    const exists = current.workModes.includes(mode);
    const nextModes = exists
      ? current.workModes.filter((x) => x !== mode)
      : [...current.workModes, mode];
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      workModes: nextModes,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      `${exists ? "Removed" : "Added"} ${formatWorkModeLabel(mode)}`,
    );
    await editTelegramMessage(
      chatId,
      messageId,
      [
        "<b>🏢 Select Work Modes</b>",
        "",
        "Tap modes to toggle them on/off. Leave none selected to allow all modes.",
      ].join("\n"),
      buildWorkModeButtons(saved.workModes),
    );
    return;
  }

  if (action === "filters" && payload === "toggle_gemini") {
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      enableGeminiSearch: !current.enableGeminiSearch,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      `🌐 Gemini Web Search: ${saved.enableGeminiSearch ? "ON" : "OFF"}`,
    );
    await editTelegramMessage(
      chatId,
      messageId,
      buildFiltersMenuMessage(
        saved,
        `Gemini Web Search ${saved.enableGeminiSearch ? "ON" : "OFF"}`,
      ),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  if (action === "filters" && payload === "reset") {
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      targetRoles: [],
      excludeRoles: [],
      targetLocations: [],
      seniorityLevels: [],
      workModes: [],
      enableGeminiSearch: false,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      "♻️ Search filters reset to defaults",
    );
    await editTelegramMessage(
      chatId,
      messageId,
      buildFiltersMenuMessage(saved, "Reset to Defaults"),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  await answerTelegramCallbackQuery(callbackId, "Unknown filters action.");
}

async function handleResumeCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  action: string,
  payload: string,
): Promise<void> {
  const userId = await resolveUserIdByChatId(chatId);
  if (!userId) {
    await answerTelegramCallbackQuery(callbackId, UNLINKED_ALERT, true);
    return;
  }

  const current = await getUserResumePreferences(userId);

  if (action === "resume" && payload === "menu") {
    await answerTelegramCallbackQuery(callbackId, "Resume menu");
    await editTelegramMessage(
      chatId,
      messageId,
      buildResumeMenuMessage(current),
      buildResumeMenuButtons(current),
    );
    return;
  }

  if (action === "resume" && payload === "track_menu") {
    await answerTelegramCallbackQuery(callbackId, "Select preferred track");
    await editTelegramMessage(
      chatId,
      messageId,
      [
        "<b>🎯 Choose Preferred Resume Track</b>",
        "",
        "Select <b>Auto</b> to let Gemini pick the best track per job, or force a specific track for all tailored resumes.",
      ].join("\n"),
      buildResumeTrackButtons(current.preferredTrack),
    );
    return;
  }

  if (action === "resume_track") {
    const candidate = payload as ResumeTrack;
    if (!RESUME_TRACKS.includes(candidate)) {
      await answerTelegramCallbackQuery(callbackId, "Unknown track.");
      return;
    }
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      preferredTrack: candidate,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      `🎯 Track set to ${formatTrackLabel(candidate)}`,
    );
    await editTelegramMessage(
      chatId,
      messageId,
      buildResumeMenuMessage(
        saved,
        `Track set to ${formatTrackLabel(candidate)}`,
      ),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (action === "resume" && payload === "toggle_summary") {
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      aiSummaryTailoring: !current.aiSummaryTailoring,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      `✨ AI Summary Tailoring: ${saved.aiSummaryTailoring ? "ON" : "OFF"}`,
    );
    await editTelegramMessage(
      chatId,
      messageId,
      buildResumeMenuMessage(
        saved,
        `AI Summary Tailoring ${saved.aiSummaryTailoring ? "ON" : "OFF"}`,
      ),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (action === "resume" && payload === "reset") {
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      preferredTrack: DEFAULT_RESUME_PREFERENCES.preferredTrack,
      aiSummaryTailoring: DEFAULT_RESUME_PREFERENCES.aiSummaryTailoring,
      customHeadline: null,
      highlightedSkills: [],
      tailoringNote: null,
    });
    await answerTelegramCallbackQuery(
      callbackId,
      "♻️ Resume preferences reset to defaults",
    );
    await editTelegramMessage(
      chatId,
      messageId,
      buildResumeMenuMessage(saved, "Reset to Defaults"),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  await answerTelegramCallbackQuery(callbackId, "Unknown resume action.");
}

async function handleJobAlertCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  action: "apply" | "save" | "skip",
  applicationId: string,
): Promise<void> {
  const userId = await resolveUserIdByChatId(chatId);
  if (!userId) {
    await answerTelegramCallbackQuery(callbackId, UNLINKED_ALERT, true);
    return;
  }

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

    const linkRow: TelegramInlineButton[] = [];
    if (safeJobUrl) linkRow.push({ text: "🔗 Open Job", url: safeJobUrl });
    if (safeResumeUrl) {
      linkRow.push({ text: "📄 Tailored CV", url: safeResumeUrl });
    }

    const locationSuffix = app.location ? ` (${app.location})` : "";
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

    const appUrl =
      process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
      "https://job-track-five.vercel.app";

    const linkRow: TelegramInlineButton[] = [];
    if (safeJobUrl) linkRow.push({ text: "🔗 Open Job", url: safeJobUrl });
    if (safeResumeUrl) {
      linkRow.push({ text: "📄 Tailored CV", url: safeResumeUrl });
    }

    const actionRow: TelegramInlineButton[] = [
      { text: "🖥️ Open in JobTrack", url: appUrl },
      { text: "✅ Mark Applied", callback_data: `apply:${app.id}` },
    ];

    const locationSuffix = app.location ? ` (${app.location})` : "";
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

export async function handleTelegramCallback(
  cb: NonNullable<TelegramUpdate["callback_query"]>,
): Promise<void> {
  if (!cb.id || !cb.data || !cb.message?.chat?.id) return;

  const chatId = String(cb.message.chat.id);
  const messageId = cb.message.message_id;
  const [action, payload = ""] = cb.data.split(":", 2);

  if (action === "minscore") {
    const score = Number(payload);
    if (
      !payload ||
      !/^\d{1,3}$/.test(payload) ||
      !Number.isInteger(score) ||
      score < 0 ||
      score > 100
    ) {
      await answerTelegramCallbackQuery(cb.id, "Invalid score value.");
      return;
    }

    const userId = await resolveUserIdByChatId(chatId);
    if (!userId) {
      await answerTelegramCallbackQuery(cb.id, UNLINKED_ALERT, true);
      return;
    }

    await prisma.user.update({
      where: { id: userId },
      data: { agentMinFitScore: score },
    });
    revalidateTag(settingsTag(userId));

    await answerTelegramCallbackQuery(
      cb.id,
      `🎯 Minimum fit score set to ${score}/100`,
    );
    await editTelegramMessage(
      chatId,
      messageId,
      buildMinScoreMessage(score, true),
      buildMinScoreButtons(score),
    );
    return;
  }

  if (
    action === "filters" ||
    action === "filters_seniority" ||
    action === "filters_workmode"
  ) {
    await handleFiltersCallback(cb.id, chatId, messageId, action, payload);
    return;
  }

  if (action === "resume" || action === "resume_track") {
    await handleResumeCallback(cb.id, chatId, messageId, action, payload);
    return;
  }

  if (payload && action === "autoapply") {
    const userId = await resolveUserIdByChatId(chatId);
    if (!userId) {
      await answerTelegramCallbackQuery(cb.id, UNLINKED_ALERT, true);
      return;
    }
    const app = await prisma.application.findFirst({
      where: { id: payload, UserId: userId },
      select: { id: true, url: true, company: true },
    });
    if (!app) {
      await answerTelegramCallbackQuery(cb.id, "Application not found.", true);
      return;
    }
    if (!detectSupportedAts(app.url)) {
      await answerTelegramCallbackQuery(
        cb.id,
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
      cb.id,
      result.ok
        ? `🤖 Auto-Apply started for ${app.company}!`
        : result.error || "Could not start Auto-Apply.",
      !result.ok,
    );
    return;
  }

  if (
    payload &&
    (action === "apply" || action === "save" || action === "skip")
  ) {
    await handleJobAlertCallback(cb.id, chatId, messageId, action, payload);
    return;
  }

  await answerTelegramCallbackQuery(cb.id, "Unknown action.");
}
