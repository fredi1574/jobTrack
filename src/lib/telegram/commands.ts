import "server-only";

import { settingsTag } from "@/lib/cache-tags";
import { triggerManualJobSearch } from "@/lib/job-search-trigger";
import {
  escapeTelegramHtml,
  sendTelegramDirectMessage,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatTrackLabel,
  RESUME_TRACKS,
  type ResumeTrack,
} from "@/lib/resume-preferences";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import {
  getUserResumePreferences,
  resolveUserIdByChatId,
  saveUserResumePreferences,
} from "./helpers";
import {
  buildFiltersMenuButtons,
  buildFiltersMenuMessage,
  buildMinScoreButtons,
  buildMinScoreMessage,
  buildResumeMenuButtons,
  buildResumeMenuMessage,
  buildResumeTrackButtons,
  updateStringListCommand,
} from "./menus";

const UNLINKED_MESSAGE =
  'Your Telegram account is not linked to JobTrack yet. Open JobTrack → <b>Settings</b> and click <b>Connect Telegram in 1 Click</b> to verify and link your account.';

function clampListItems(items: string[], maxItems: number, maxLen: number): string[] {
  return items
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

async function handleFiltersCommand(
  chatId: number,
  incomingText: string,
): Promise<void> {
  const userId = await resolveUserIdByChatId(String(chatId));
  if (!userId) {
    await sendTelegramDirectMessage(chatId, UNLINKED_MESSAGE);
    return;
  }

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

async function handleResumeCommand(
  chatId: number,
  incomingText: string,
): Promise<void> {
  const userId = await resolveUserIdByChatId(String(chatId));
  if (!userId) {
    await sendTelegramDirectMessage(chatId, UNLINKED_MESSAGE);
    return;
  }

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

async function handleMinScoreCommand(
  chatId: number,
  incomingText: string,
): Promise<void> {
  const userId = await resolveUserIdByChatId(String(chatId));
  if (!userId) {
    await sendTelegramDirectMessage(chatId, UNLINKED_MESSAGE);
    return;
  }

  const parts = incomingText.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { agentMinFitScore: true },
    });
    const currentScore = user?.agentMinFitScore ?? 70;
    await sendTelegramDirectMessage(
      chatId,
      buildMinScoreMessage(currentScore, false),
      buildMinScoreButtons(currentScore),
    );
    return;
  }

  const rawVal = parts[1];
  const parsedScore = Number(rawVal);
  if (
    !/^\d{1,3}$/.test(rawVal) ||
    !Number.isInteger(parsedScore) ||
    parsedScore < 0 ||
    parsedScore > 100
  ) {
    await sendTelegramDirectMessage(
      chatId,
      "Please provide a whole number between <code>0</code> and <code>100</code>, e.g. <code>/minscore 65</code>.",
    );
    return;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { agentMinFitScore: parsedScore },
  });
  revalidateTag(settingsTag(userId));

  await sendTelegramDirectMessage(
    chatId,
    buildMinScoreMessage(parsedScore, true),
    buildMinScoreButtons(parsedScore),
  );
}

/**
 * Dispatches incoming Telegram slash commands. Returns true if handled.
 */
export async function handleTelegramMessage(
  chatId: number,
  incomingText: string,
): Promise<boolean> {
  // Handle 1-click verified deep-link: /start link_<token>
  const linkMatch = /^\/start(?:@\w+)?\s+link_([a-f0-9]{16,128})$/i.exec(
    incomingText,
  );
  if (linkMatch) {
    const token = linkMatch[1];
    const targetUser = await prisma.user.findUnique({
      where: { telegramLinkToken: token },
      select: {
        id: true,
        name: true,
        email: true,
        telegramLinkTokenExpiresAt: true,
      },
    });

    if (
      !targetUser ||
      !targetUser.telegramLinkTokenExpiresAt ||
      targetUser.telegramLinkTokenExpiresAt.getTime() < Date.now()
    ) {
      await sendTelegramDirectMessage(
        chatId,
        "⚠️ This connection link has expired or is invalid. Please click <b>Connect Telegram in 1 Click</b> again in JobTrack Settings.",
      );
      return true;
    }

    const chatIdStr = String(chatId);
    const conflict = await prisma.user.findFirst({
      where: {
        telegramChatId: chatIdStr,
        id: { not: targetUser.id },
      },
      select: { id: true },
    });

    if (conflict) {
      await sendTelegramDirectMessage(
        chatId,
        "⚠️ This Telegram account is already linked to a different JobTrack user. Disconnect it there first, then try again.",
      );
      return true;
    }

    try {
      await prisma.user.update({
        where: { id: targetUser.id },
        data: {
          telegramChatId: chatIdStr,
          telegramLinkToken: null,
          telegramLinkTokenExpiresAt: null,
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        await sendTelegramDirectMessage(
          chatId,
          "⚠️ This Telegram account is already linked to a different JobTrack user. Disconnect it there first, then try again.",
        );
        return true;
      }
      throw err;
    }
    revalidateTag(settingsTag(targetUser.id));

    const displayUser = escapeTelegramHtml(
      targetUser.name || targetUser.email,
    );
    await sendTelegramDirectMessage(
      chatId,
      [
        "<b>✅ Telegram Connected!</b>",
        "",
        `Your Telegram is now linked to your JobTrack account (${displayUser}).`,
        "",
        "Try <code>/search</code> to run a job search right now, <code>/filters</code> to edit your criteria, <code>/minscore</code> to set your AI match threshold, or <code>/resume</code> to customize resume tailoring.",
      ].join("\n"),
    );
    return true;
  }

  if (incomingText.startsWith("/start") || incomingText.startsWith("/id")) {
    const appUrl =
      process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
      "https://job-track-five.vercel.app";
    const settingsUrl = escapeTelegramHtml(`${appUrl}/settings`);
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
    const userId = await resolveUserIdByChatId(String(chatId));
    if (!userId) {
      await sendTelegramDirectMessage(chatId, UNLINKED_MESSAGE);
      return true;
    }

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
