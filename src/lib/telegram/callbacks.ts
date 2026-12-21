import "server-only";

import { answerTelegramCallbackQuery } from "@/lib/notifications";
import { handleMinScoreCallback } from "./handlers/account-handlers";
import { handleFiltersCallback } from "./handlers/filters-handlers";
import {
  handleAutoApplyCallback,
  handleJobAlertCallback,
} from "./handlers/job-alert-handlers";
import { handleResumeCallback } from "./handlers/resume-handlers";
import type { TelegramUpdate } from "./helpers";

export async function handleTelegramCallback(
  cb: NonNullable<TelegramUpdate["callback_query"]>,
): Promise<void> {
  if (!cb.id || !cb.data || !cb.message?.chat?.id) return;

  const chatId = String(cb.message.chat.id);
  const messageId = cb.message.message_id;
  const [action, payload = ""] = cb.data.split(":", 2);

  if (action === "minscore") {
    await handleMinScoreCallback(cb.id, chatId, messageId, payload);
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
    await handleAutoApplyCallback(cb.id, chatId, payload);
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
