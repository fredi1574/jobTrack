import "server-only";

import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  sendTelegramDirectMessage,
} from "@/lib/notifications";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatTrackLabel,
  RESUME_TRACKS,
  type ResumeTrack,
} from "@/lib/resume-preferences";
import {
  clampListItems,
  getUserResumePreferences,
  requireLinkedUserForCallback,
  requireLinkedUserForCommand,
  saveUserResumePreferences,
} from "../helpers";
import {
  buildResumeMenuButtons,
  buildResumeMenuMessage,
  buildResumeTrackButtons,
  updateStringListCommand,
} from "../menus";

export async function handleResumeCommand(
  chatId: number,
  incomingText: string,
): Promise<void> {
  const userId = await requireLinkedUserForCommand(chatId);
  if (!userId) return;

  const rest = incomingText.replace(/^\/resume(?:@\w+)?\s*/i, "").trim();
  const current = await getUserResumePreferences(userId);

  if (!rest) {
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(current),
      buildResumeMenuButtons(current),
    );
    return;
  }

  const firstSpace = rest.search(/\s/);
  const sub = (
    firstSpace === -1 ? rest : rest.slice(0, firstSpace)
  ).toLowerCase();
  const arg = firstSpace === -1 ? "" : rest.slice(firstSpace).trim();

  if (sub === "reset") {
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      preferredTrack: DEFAULT_RESUME_PREFERENCES.preferredTrack,
      aiSummaryTailoring: DEFAULT_RESUME_PREFERENCES.aiSummaryTailoring,
      customHeadline: null,
      highlightedSkills: [],
      tailoringNote: null,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(saved, "Reset to Defaults"),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (sub === "track") {
    const candidate = arg.toLowerCase() as ResumeTrack;
    if (!RESUME_TRACKS.includes(candidate)) {
      await sendTelegramDirectMessage(
        chatId,
        `Choose a track: ${RESUME_TRACKS.map((t) => `<code>${t}</code>`).join(", ")}.\nExample: <code>/resume track devops</code>`,
        buildResumeTrackButtons(current.preferredTrack),
      );
      return;
    }
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      preferredTrack: candidate,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(
        saved,
        `Track set to ${formatTrackLabel(candidate)}`,
      ),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (sub === "summary") {
    const normalized = arg.toLowerCase();
    if (normalized !== "on" && normalized !== "off") {
      await sendTelegramDirectMessage(
        chatId,
        "Use <code>/resume summary on</code> or <code>/resume summary off</code>.",
      );
      return;
    }
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      aiSummaryTailoring: normalized === "on",
    });
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(
        saved,
        `AI Summary Tailoring ${saved.aiSummaryTailoring ? "ON" : "OFF"}`,
      ),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (sub === "headline") {
    if (!arg) {
      await sendTelegramDirectMessage(
        chatId,
        "Send <code>/resume headline &lt;your custom headline&gt;</code> or <code>/resume headline clear</code>.",
      );
      return;
    }
    const nextHeadline =
      arg.toLowerCase() === "clear" ? null : arg.slice(0, 120);
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      customHeadline: nextHeadline,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(
        saved,
        nextHeadline ? "Headline Updated" : "Headline Cleared",
      ),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (sub === "note") {
    if (!arg) {
      await sendTelegramDirectMessage(
        chatId,
        "Send <code>/resume note &lt;instructions for Gemini&gt;</code> or <code>/resume note clear</code>.\nExample: <code>/resume note Emphasize Docker, CI/CD, and Terraform; keep summary under 2 sentences</code>",
      );
      return;
    }
    const nextNote = arg.toLowerCase() === "clear" ? null : arg.slice(0, 400);
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      tailoringNote: nextNote,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(
        saved,
        nextNote ? "AI Note Updated" : "AI Note Cleared",
      ),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  if (sub === "skills") {
    if (!arg) {
      await sendTelegramDirectMessage(
        chatId,
        [
          "Manage highlighted skills with:",
          "• <code>/resume skills Docker, Kubernetes, Terraform</code> (replace list)",
          "• <code>/resume skills add AWS</code>",
          "• <code>/resume skills remove AWS</code>",
          "• <code>/resume skills clear</code>",
        ].join("\n"),
      );
      return;
    }

    const nextSkills = clampListItems(
      updateStringListCommand(current.highlightedSkills, arg),
      15,
      40,
    );
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      highlightedSkills: nextSkills,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildResumeMenuMessage(saved, "Highlighted Skills Updated"),
      buildResumeMenuButtons(saved),
    );
    return;
  }

  await sendTelegramDirectMessage(
    chatId,
    "Unknown <code>/resume</code> subcommand. Send <code>/resume</code> to open the menu.",
  );
}

export async function handleResumeCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  action: string,
  payload: string,
): Promise<void> {
  const userId = await requireLinkedUserForCallback(callbackId, chatId);
  if (!userId) return;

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
