import "server-only";

import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  sendTelegramDirectMessage,
} from "@/lib/notifications";
import {
  formatSeniorityLabel,
  formatWorkModeLabel,
  SENIORITY_LEVELS,
  WORK_MODES,
  type SeniorityLevel,
  type WorkMode,
} from "@/lib/resume-preferences";
import {
  clampListItems,
  getUserResumePreferences,
  requireLinkedUserForCallback,
  requireLinkedUserForCommand,
  saveUserResumePreferences,
} from "../helpers";
import {
  buildFiltersMenuButtons,
  buildFiltersMenuMessage,
  buildSeniorityButtons,
  buildWorkModeButtons,
  updateStringListCommand,
} from "../menus";

export async function handleFiltersCommand(
  chatId: number,
  incomingText: string,
): Promise<void> {
  const userId = await requireLinkedUserForCommand(chatId);
  if (!userId) return;

  const rest = incomingText.replace(/^\/filters(?:@\w+)?\s*/i, "").trim();
  const current = await getUserResumePreferences(userId);

  if (!rest) {
    await sendTelegramDirectMessage(
      chatId,
      buildFiltersMenuMessage(current),
      buildFiltersMenuButtons(current),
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
      targetRoles: [],
      excludeRoles: [],
      targetLocations: [],
      seniorityLevels: [],
      workModes: [],
      enableGeminiSearch: false,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildFiltersMenuMessage(saved, "Reset to Defaults"),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  if (sub === "roles") {
    if (!arg) {
      await sendTelegramDirectMessage(
        chatId,
        "Manage target roles:\n• <code>/filters roles devops, full stack, backend</code>\n• <code>/filters roles add sre</code>\n• <code>/filters roles remove frontend</code>\n• <code>/filters roles clear</code>",
      );
      return;
    }
    const nextRoles = clampListItems(
      updateStringListCommand(current.targetRoles, arg),
      20,
      60,
    );
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      targetRoles: nextRoles,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildFiltersMenuMessage(saved, "Target Roles Updated"),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  if (sub === "exclude") {
    if (!arg) {
      await sendTelegramDirectMessage(
        chatId,
        "Manage excluded keywords:\n• <code>/filters exclude unpaid, sales, helpdesk</code>\n• <code>/filters exclude add php</code>\n• <code>/filters exclude remove intern</code>\n• <code>/filters exclude clear</code>",
      );
      return;
    }
    const nextExclude = clampListItems(
      updateStringListCommand(current.excludeRoles, arg),
      20,
      60,
    );
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      excludeRoles: nextExclude,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildFiltersMenuMessage(saved, "Excluded Roles Updated"),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  if (sub === "locations" || sub === "location") {
    if (!arg) {
      await sendTelegramDirectMessage(
        chatId,
        "Manage target locations (first location gets priority):\n• <code>/filters locations Tel Aviv, Ramat Gan, Herzliya, Israel</code>\n• <code>/filters locations add Petah Tikva</code>\n• <code>/filters locations remove Haifa</code>\n• <code>/filters locations clear</code>",
      );
      return;
    }
    const nextLocations = clampListItems(
      updateStringListCommand(current.targetLocations, arg),
      20,
      60,
    );
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      targetLocations: nextLocations,
    });
    await sendTelegramDirectMessage(
      chatId,
      buildFiltersMenuMessage(saved, "Locations Updated"),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  if (sub === "gemini") {
    const normalized = arg.toLowerCase();
    if (normalized !== "on" && normalized !== "off") {
      await sendTelegramDirectMessage(
        chatId,
        "Use <code>/filters gemini on</code> or <code>/filters gemini off</code>.",
      );
      return;
    }
    const saved = await saveUserResumePreferences(userId, {
      ...current,
      enableGeminiSearch: normalized === "on",
    });
    await sendTelegramDirectMessage(
      chatId,
      buildFiltersMenuMessage(
        saved,
        `Gemini Web Search ${saved.enableGeminiSearch ? "ON" : "OFF"}`,
      ),
      buildFiltersMenuButtons(saved),
    );
    return;
  }

  await sendTelegramDirectMessage(
    chatId,
    "Unknown <code>/filters</code> subcommand. Send <code>/filters</code> to open the menu.",
  );
}

export async function handleFiltersCallback(
  callbackId: string,
  chatId: string,
  messageId: number,
  action: string,
  payload: string,
): Promise<void> {
  const userId = await requireLinkedUserForCallback(callbackId, chatId);
  if (!userId) return;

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
