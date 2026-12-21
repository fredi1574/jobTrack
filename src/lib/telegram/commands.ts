import "server-only";

import { triggerManualJobSearch } from "@/lib/job-search-trigger";
import {
  escapeTelegramHtml,
  sendTelegramDirectMessage,
} from "@/lib/notifications";
import {
  handleDeepLinkStart,
  handleMinScoreCommand,
} from "./handlers/account-handlers";
import { handleFiltersCommand } from "./handlers/filters-handlers";
import { handleResumeCommand } from "./handlers/resume-handlers";
import { getTelegramAppUrl, requireLinkedUserForCommand } from "./helpers";

/**
 * Dispatches incoming Telegram slash commands. Returns true if handled.
 */
export async function handleTelegramMessage(
  chatId: number,
  incomingText: string,
): Promise<boolean> {
  const linkMatch = /^\/start(?:@\w+)?\s+link_([a-f0-9]{16,128})$/i.exec(
    incomingText,
  );
  if (linkMatch) {
    await handleDeepLinkStart(chatId, linkMatch[1]);
    return true;
  }

  if (incomingText.startsWith("/start") || incomingText.startsWith("/id")) {
    const settingsUrl = escapeTelegramHtml(`${getTelegramAppUrl()}/settings`);
    await sendTelegramDirectMessage(
      chatId,
      [
        "<b>Welcome to JobTrack Alerts!</b> 👋",
        "",
        `Your numeric Telegram Chat ID is: <code>${chatId}</code>`,
        "",
        `To link this chat securely, open <a href="${settingsUrl}">JobTrack Settings</a> and click <b>Connect Telegram in 1 Click</b>.`,
        "",
        "Tip: Send <code>/search</code> to run a job search now, <code>/filters</code> to edit your search criteria, <code>/minscore</code> to adjust your AI match threshold, or <code>/resume</code> to customize your tailored resume preferences.",
      ].join("\n"),
    );
    return true;
  }

  if (/^\/help(?:@\w+)?$/i.test(incomingText)) {
    await sendTelegramDirectMessage(
      chatId,
      [
        "<b>JobTrack Bot Commands</b> 🤖",
        "",
        "• <code>/search</code> — Run an on-demand job search right now",
        "• <code>/filters</code> — View &amp; edit job search criteria (seniority, work modes, roles, locations, Gemini Web Search)",
        "• <code>/resume</code> — View &amp; customize resume track, AI summary, headline, highlighted skills, and AI note",
        "• <code>/minscore</code> — View or change your minimum AI job match score (0–100)",
        "• <code>/id</code> — Show your numeric Telegram Chat ID",
      ].join("\n"),
    );
    return true;
  }

  if (/^\/(search|run)(?:@\w+)?$/i.test(incomingText)) {
    const userId = await requireLinkedUserForCommand(chatId);
    if (!userId) return true;

    const result = await triggerManualJobSearch(userId);
    await sendTelegramDirectMessage(
      chatId,
      result.ok
        ? `🔍 <b>Job search started!</b>\n\n${escapeTelegramHtml(result.message || "")}`
        : `⚠️ ${escapeTelegramHtml(result.error || "Could not start job search.")}`,
    );
    return true;
  }

  if (/^\/filters(?:@\w+)?(?:\s+[\s\S]*)?$/i.test(incomingText)) {
    await handleFiltersCommand(chatId, incomingText);
    return true;
  }

  if (/^\/resume(?:@\w+)?(?:\s+[\s\S]*)?$/i.test(incomingText)) {
    await handleResumeCommand(chatId, incomingText);
    return true;
  }

  if (/^\/(minscore|score)(?:@\w+)?(?:\s+.*)?$/i.test(incomingText)) {
    await handleMinScoreCommand(chatId, incomingText);
    return true;
  }

  return false;
}
