import "server-only";

import { settingsTag } from "@/lib/cache-tags";
import { triggerManualJobSearch } from "@/lib/job-search-trigger";
import { sendTelegramDirectMessage } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatTrackLabel,
  RESUME_TRACKS,
  type ResumeTrack,
} from "@/lib/resume-preferences";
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
  "Your Telegram Chat ID is not linked to a JobTrack account yet. Send `/id` to get your Chat ID and save it in JobTrack Settings.";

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
        "Manage target roles:\n• `/filters roles devops, full stack, backend`\n• `/filters roles add sre`\n• `/filters roles remove frontend`\n• `/filters roles clear`",
      );
      return;
    }
    const nextRoles = updateStringListCommand(current.targetRoles, arg).slice(
      0,
      20,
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
        "Manage excluded keywords:\n• `/filters exclude unpaid, sales, helpdesk`\n• `/filters exclude add php`\n• `/filters exclude remove intern`\n• `/filters exclude clear`",
      );
      return;
    }
    const nextExclude = updateStringListCommand(
      current.excludeRoles,
      arg,
    ).slice(0, 20);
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
        "Manage target locations (first location gets priority):\n• `/filters locations Tel Aviv, Ramat Gan, Herzliya, Israel`\n• `/filters locations add Petah Tikva`\n• `/filters locations remove Haifa`\n• `/filters locations clear`",
      );
      return;
    }
    const nextLocations = updateStringListCommand(
      current.targetLocations,
      arg,
    ).slice(0, 20);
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
        "Use `/filters gemini on` or `/filters gemini off`.",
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
    "Unknown `/filters` subcommand. Send `/filters` to open the menu.",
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
        `Choose a track: ${RESUME_TRACKS.map((t) => `\`${t}\``).join(", ")}.\nExample: \`/resume track devops\``,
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
        "Use `/resume summary on` or `/resume summary off`.",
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
        "Send `/resume headline <your custom headline>` or `/resume headline clear`.",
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
        "Send `/resume note <instructions for Gemini>` or `/resume note clear`.\nExample: `/resume note Emphasize Docker, CI/CD, and Terraform; keep summary under 2 sentences`",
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
          "• `/resume skills Docker, Kubernetes, Terraform` (replace list)",
          "• `/resume skills add AWS`",
          "• `/resume skills remove AWS`",
          "• `/resume skills clear`",
        ].join("\n"),
      );
      return;
    }

    const nextSkills = updateStringListCommand(
      current.highlightedSkills,
      arg,
    ).slice(0, 15);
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
    "Unknown `/resume` subcommand. Send `/resume` to open the menu.",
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
      "Please provide a whole number between `0` and `100`, e.g. `/minscore 65`.",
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
        "⚠️ This connection link has expired or is invalid. Please click *Connect in 1 Click* again in JobTrack Settings.",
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

    await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        telegramChatId: chatIdStr,
        telegramLinkToken: null,
        telegramLinkTokenExpiresAt: null,
      },
    });
    revalidateTag(settingsTag(targetUser.id));

    await sendTelegramDirectMessage(
      chatId,
      [
        "*✅ Telegram Connected!*",
        "",
        `Your Telegram is now linked to your JobTrack account (${targetUser.name || targetUser.email}).`,
        "",
        "Try `/search` to run a job search right now, `/filters` to edit your criteria, `/minscore` to set your AI match threshold, or `/resume` to customize resume tailoring.",
      ].join("\n"),
    );
    return true;
  }

  if (incomingText.startsWith("/start") || incomingText.startsWith("/id")) {
    const appUrl =
      process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
      "https://job-track-five.vercel.app";
    await sendTelegramDirectMessage(
      chatId,
      [
        "*Welcome to JobTrack Alerts!* 👋",
        "",
        `Your numeric Telegram Chat ID is: \`${chatId}\``,
        "",
        `Tap the number above to copy it, paste it into JobTrack → *Settings* (${appUrl}/settings), and click *Save Telegram Settings*.`,
        "",
        "Tip: Send `/search` to run a job search now, `/filters` to edit your search criteria, `/minscore` to adjust your AI match threshold, or `/resume` to customize your tailored resume preferences.",
      ].join("\n"),
    );
    return true;
  }

  if (/^\/help(?:@\w+)?$/i.test(incomingText)) {
    await sendTelegramDirectMessage(
      chatId,
      [
        "*JobTrack Bot Commands* 🤖",
        "",
        "• `/search` — Run an on-demand job search right now",
        "• `/filters` — View & edit job search criteria (seniority, work modes, roles, locations, Gemini Web Search)",
        "• `/resume` — View & customize resume track, AI summary, headline, highlighted skills, and AI note",
        "• `/minscore` — View or change your minimum AI job match score (0–100)",
        "• `/id` — Show your numeric Telegram Chat ID",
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
        ? `🔍 *Job search started!*\n\n${result.message}`
        : `⚠️ ${result.error || "Could not start job search."}`,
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
