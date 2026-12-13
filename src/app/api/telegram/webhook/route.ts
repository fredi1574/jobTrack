import { applicationsTag, settingsTag } from "@/lib/cache-tags";
import { triggerManualJobSearch } from "@/lib/job-search-trigger";
import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  escapeTelegramMarkdown,
  sendTelegramDirectMessage,
  type TelegramInlineButton,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_RESUME_PREFERENCES,
  formatSeniorityLabel,
  formatTrackLabel,
  formatWorkModeLabel,
  normalizeResumePreferences,
  RESUME_TRACKS,
  resumePreferencesSchema,
  SENIORITY_LEVELS,
  WORK_MODES,
  type ResumePreferences,
  type ResumeTrack,
  type SeniorityLevel,
  type WorkMode,
} from "@/lib/resume-preferences";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

interface TelegramUpdate {
  message?: {
    message_id: number;
    text?: string;
    chat: {
      id: number;
    };
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      message_id: number;
      chat: {
        id: number;
      };
    };
  };
}

function verifyWebhookSecret(request: NextRequest): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!expected) return false;

  const provided =
    request.headers.get("x-telegram-bot-api-secret-token")?.trim() || "";
  if (!provided) return false;

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

async function resolveUserIdByChatId(chatId: string): Promise<string | null> {
  const user = await prisma.user.findFirst({
    where: { telegramChatId: chatId },
    select: { id: true },
  });
  if (user?.id) return user.id;

  const envChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
  if (envChatId && ownerId && envChatId === chatId) {
    return ownerId;
  }

  return null;
}

function formatTodayUtc(): string {
  const d = new Date();
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

const MIN_SCORE_PRESETS = [55, 60, 65, 70, 75, 80] as const;

function buildMinScoreButtons(currentScore: number): TelegramInlineButton[][] {
  const buttons: TelegramInlineButton[] = MIN_SCORE_PRESETS.map((score) => ({
    text: score === currentScore ? `• ${score} •` : String(score),
    callback_data: `minscore:${score}`,
  }));
  return [buttons.slice(0, 3), buttons.slice(3)];
}

function buildMinScoreMessage(currentScore: number, updated = false): string {
  const header = updated
    ? `*🎯 Minimum AI Fit Score Updated: ${currentScore}/100*`
    : `*🎯 Minimum AI Fit Score: ${currentScore}/100*`;
  return [
    header,
    "",
    "Only jobs scoring at or above this threshold will be saved to JobTrack and sent to Telegram.",
    "",
    "Tap a preset below, or send `/minscore <0-100>` (e.g. `/minscore 65`).",
  ].join("\n");
}

function buildResumeMenuMessage(
  prefs: ResumePreferences,
  statusBanner?: string,
): string {
  const lines = [
    statusBanner
      ? `*📄 Resume Preferences — ${escapeTelegramMarkdown(statusBanner)}*`
      : "*📄 Resume Preferences*",
    "",
    `• *Track:* ${escapeTelegramMarkdown(formatTrackLabel(prefs.preferredTrack))}`,
    `• *AI Summary Tailoring:* ${prefs.aiSummaryTailoring ? "ON" : "OFF"}`,
    `• *Custom Headline:* ${prefs.customHeadline ? escapeTelegramMarkdown(prefs.customHeadline) : "_Default (from track)_"}`,
    `• *Highlighted Skills:* ${prefs.highlightedSkills.length > 0 ? escapeTelegramMarkdown(prefs.highlightedSkills.join(", ")) : "_None_"}`,
    `• *AI Tailoring Note:* ${prefs.tailoringNote ? escapeTelegramMarkdown(prefs.tailoringNote) : "_None_"}`,
    "",
    "*Quick text commands:*",
    "`/resume headline <text | clear>`",
    "`/resume skills <a, b, c | add <x> | remove <x> | clear>`",
    "`/resume note <text | clear>`",
  ];
  return lines.join("\n");
}

function buildResumeMenuButtons(
  prefs: ResumePreferences,
): TelegramInlineButton[][] {
  return [
    [
      {
        text: `🎯 Track: ${formatTrackLabel(prefs.preferredTrack)}`,
        callback_data: "resume:track_menu",
      },
    ],
    [
      {
        text: `✨ AI Summary: ${prefs.aiSummaryTailoring ? "ON" : "OFF"}`,
        callback_data: "resume:toggle_summary",
      },
      {
        text: "♻️ Reset Defaults",
        callback_data: "resume:reset",
      },
    ],
  ];
}

function buildResumeTrackButtons(
  currentTrack: ResumeTrack,
): TelegramInlineButton[][] {
  const trackButtons: TelegramInlineButton[] = RESUME_TRACKS.map((track) => ({
    text:
      track === currentTrack
        ? `• ${formatTrackLabel(track)} •`
        : formatTrackLabel(track),
    callback_data: `resume_track:${track}`,
  }));
  return [
    trackButtons.slice(0, 2),
    trackButtons.slice(2, 5),
    [{ text: "⬅️ Back to Resume Menu", callback_data: "resume:menu" }],
  ];
}

async function getUserResumePreferences(
  userId: string,
): Promise<ResumePreferences> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { resumePreferences: true },
  });
  return normalizeResumePreferences(user?.resumePreferences);
}

async function saveUserResumePreferences(
  userId: string,
  prefs: ResumePreferences,
): Promise<ResumePreferences> {
  const normalized = resumePreferencesSchema.parse(prefs);
  await prisma.user.update({
    where: { id: userId },
    data: {
      resumePreferences: normalized as unknown as Prisma.InputJsonValue,
    },
  });
  revalidateTag(settingsTag(userId));
  return normalized;
}

function buildFiltersMenuMessage(
  prefs: ResumePreferences,
  statusBanner?: string,
): string {
  const seniorityText =
    prefs.seniorityLevels.length > 0
      ? prefs.seniorityLevels.map(formatSeniorityLabel).join(", ")
      : "_Default (Junior)_";
  const workModeText =
    prefs.workModes.length > 0
      ? prefs.workModes.map(formatWorkModeLabel).join(", ")
      : "_Any (Remote, Hybrid, On-site)_";
  const rolesText =
    prefs.targetRoles.length > 0
      ? escapeTelegramMarkdown(prefs.targetRoles.join(", "))
      : "_Default (DevOps, Full-Stack, Backend, Frontend)_";
  const excludeText =
    prefs.excludeRoles.length > 0
      ? escapeTelegramMarkdown(prefs.excludeRoles.join(", "))
      : "_Default_";
  const locationsText =
    prefs.targetLocations.length > 0
      ? escapeTelegramMarkdown(prefs.targetLocations.join(", "))
      : "_Default (Central Israel + Remote)_";

  const lines = [
    statusBanner
      ? `*🔍 Job Search Filters — ${escapeTelegramMarkdown(statusBanner)}*`
      : "*🔍 Job Search Filters*",
    "",
    `• *Seniority:* ${seniorityText}`,
    `• *Work Modes:* ${workModeText}`,
    `• *Target Roles:* ${rolesText}`,
    `• *Extra Exclusions:* ${excludeText}`,
    `• *Locations:* ${locationsText}`,
    `• *Gemini Web Search:* ${prefs.enableGeminiSearch ? "ON" : "OFF"}`,
    "",
    "*Quick text commands:*",
    "`/filters roles <a, b | add <x> | remove <x> | clear>`",
    "`/filters exclude <a, b | add <x> | remove <x> | clear>`",
    "`/filters locations <a, b | add <x> | remove <x> | clear>`",
    "`/filters gemini <on | off>`",
  ];
  return lines.join("\n");
}

function buildFiltersMenuButtons(
  prefs: ResumePreferences,
): TelegramInlineButton[][] {
  return [
    [
      { text: "🎓 Seniority Levels", callback_data: "filters:seniority_menu" },
      { text: "🏢 Work Modes", callback_data: "filters:workmodes_menu" },
    ],
    [
      {
        text: `🌐 Gemini Search: ${prefs.enableGeminiSearch ? "ON" : "OFF"}`,
        callback_data: "filters:toggle_gemini",
      },
      { text: "♻️ Reset Filters", callback_data: "filters:reset" },
    ],
  ];
}

function buildSeniorityButtons(
  selected: SeniorityLevel[],
): TelegramInlineButton[][] {
  const buttons: TelegramInlineButton[] = SENIORITY_LEVELS.map((level) => {
    const active = selected.includes(level);
    return {
      text: active
        ? `✅ ${formatSeniorityLabel(level)}`
        : formatSeniorityLabel(level),
      callback_data: `filters_seniority:${level}`,
    };
  });
  return [
    buttons.slice(0, 2),
    buttons.slice(2, 4),
    buttons.slice(4),
    [{ text: "⬅️ Back to Filters", callback_data: "filters:menu" }],
  ];
}

function buildWorkModeButtons(selected: WorkMode[]): TelegramInlineButton[][] {
  const buttons: TelegramInlineButton[] = WORK_MODES.map((mode) => {
    const active = selected.includes(mode);
    return {
      text: active
        ? `✅ ${formatWorkModeLabel(mode)}`
        : formatWorkModeLabel(mode),
      callback_data: `filters_workmode:${mode}`,
    };
  });
  return [
    buttons,
    [{ text: "⬅️ Back to Filters", callback_data: "filters:menu" }],
  ];
}

function updateStringListCommand(current: string[], arg: string): string[] {
  const lowerArg = arg.toLowerCase();
  if (lowerArg === "clear") return [];
  if (lowerArg.startsWith("add ")) {
    const toAdd = arg
      .slice(4)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return [...current, ...toAdd];
  }
  if (lowerArg.startsWith("remove ")) {
    const toRemove = new Set(
      arg
        .slice(7)
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    );
    return current.filter((s) => !toRemove.has(s.toLowerCase()));
  }
  return arg
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const TELEGRAM_BOT_COMMANDS = [
  { command: "search", description: "Run an on-demand job search right now" },
  {
    command: "filters",
    description: "View & edit job search criteria (seniority, work modes, roles, locations)",
  },
  {
    command: "resume",
    description: "Customize resume track, headline, skills & AI note",
  },
  {
    command: "minscore",
    description: "View or change your minimum AI match score (0-100)",
  },
  { command: "id", description: "Show your numeric Telegram Chat ID" },
  { command: "help", description: "Show available bot commands" },
];

let botCommandsSynced = false;

async function ensureTelegramBotCommands(): Promise<void> {
  if (botCommandsSynced) return;
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/setMyCommands`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commands: TELEGRAM_BOT_COMMANDS }),
        signal: AbortSignal.timeout(5_000),
      },
    );
    if (res.ok) {
      botCommandsSynced = true;
    }
  } catch (err) {
    console.warn("Could not sync Telegram bot menu commands:", err);
  }
}

export async function POST(request: NextRequest) {
  if (!verifyWebhookSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureTelegramBotCommands();

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Handle /start or /id so new users can get their numeric Chat ID directly from the bot
  const incomingText = update.message?.text?.trim() || "";
  const messageChatId = update.message?.chat?.id;
  if (
    messageChatId &&
    (incomingText.startsWith("/start") || incomingText.startsWith("/id"))
  ) {
    const appUrl =
      process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
      "https://job-track-five.vercel.app";
    await sendTelegramDirectMessage(
      messageChatId,
      [
        "*Welcome to JobTrack Alerts!* 👋",
        "",
        `Your numeric Telegram Chat ID is: \`${messageChatId}\``,
        "",
        `Tap the number above to copy it, paste it into JobTrack → *Settings* (${appUrl}/settings), and click *Save Telegram Settings*.`,
        "",
        "Tip: Send `/search` to run a job search now, `/filters` to edit your search criteria, `/minscore` to adjust your AI match threshold, or `/resume` to customize your tailored resume preferences.",
      ].join("\n"),
    );
    return NextResponse.json({ ok: true });
  }

  // Handle /help
  if (messageChatId && /^\/help(?:@\w+)?$/i.test(incomingText)) {
    await sendTelegramDirectMessage(
      messageChatId,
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
    return NextResponse.json({ ok: true });
  }

  // Handle /search or /run to trigger an on-demand job search for this user
  if (messageChatId && /^\/(search|run)(?:@\w+)?$/i.test(incomingText)) {
    const userId = await resolveUserIdByChatId(String(messageChatId));
    if (!userId) {
      await sendTelegramDirectMessage(
        messageChatId,
        "Your Telegram Chat ID is not linked to a JobTrack account yet. Send `/id` to get your Chat ID and save it in JobTrack Settings.",
      );
      return NextResponse.json({ ok: true });
    }

    const result = await triggerManualJobSearch(userId);
    await sendTelegramDirectMessage(
      messageChatId,
      result.ok
        ? `🔍 *Job search started!*\n\n${result.message}`
        : `⚠️ ${result.error || "Could not start job search."}`,
    );
    return NextResponse.json({ ok: true });
  }

  // Handle /filters [subcommand]
  if (
    messageChatId &&
    /^\/filters(?:@\w+)?(?:\s+[\s\S]*)?$/i.test(incomingText)
  ) {
    const userId = await resolveUserIdByChatId(String(messageChatId));
    if (!userId) {
      await sendTelegramDirectMessage(
        messageChatId,
        "Your Telegram Chat ID is not linked to a JobTrack account yet. Send `/id` to get your Chat ID and save it in JobTrack Settings.",
      );
      return NextResponse.json({ ok: true });
    }

    const rest = incomingText.replace(/^\/filters(?:@\w+)?\s*/i, "").trim();
    const current = await getUserResumePreferences(userId);

    if (!rest) {
      await sendTelegramDirectMessage(
        messageChatId,
        buildFiltersMenuMessage(current),
        buildFiltersMenuButtons(current),
      );
      return NextResponse.json({ ok: true });
    }

    const firstSpace = rest.search(/\s/);
    const sub = (firstSpace === -1 ? rest : rest.slice(0, firstSpace)).toLowerCase();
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
        messageChatId,
        buildFiltersMenuMessage(saved, "Reset to Defaults"),
        buildFiltersMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "roles") {
      if (!arg) {
        await sendTelegramDirectMessage(
          messageChatId,
          "Manage target roles:\n• `/filters roles devops, full stack, backend`\n• `/filters roles add sre`\n• `/filters roles remove frontend`\n• `/filters roles clear`",
        );
        return NextResponse.json({ ok: true });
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
        messageChatId,
        buildFiltersMenuMessage(saved, "Target Roles Updated"),
        buildFiltersMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "exclude") {
      if (!arg) {
        await sendTelegramDirectMessage(
          messageChatId,
          "Manage excluded keywords:\n• `/filters exclude unpaid, sales, helpdesk`\n• `/filters exclude add php`\n• `/filters exclude remove intern`\n• `/filters exclude clear`",
        );
        return NextResponse.json({ ok: true });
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
        messageChatId,
        buildFiltersMenuMessage(saved, "Excluded Roles Updated"),
        buildFiltersMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "locations" || sub === "location") {
      if (!arg) {
        await sendTelegramDirectMessage(
          messageChatId,
          "Manage target locations (first location gets priority):\n• `/filters locations Tel Aviv, Ramat Gan, Herzliya, Israel`\n• `/filters locations add Petah Tikva`\n• `/filters locations remove Haifa`\n• `/filters locations clear`",
        );
        return NextResponse.json({ ok: true });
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
        messageChatId,
        buildFiltersMenuMessage(saved, "Locations Updated"),
        buildFiltersMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "gemini") {
      const normalized = arg.toLowerCase();
      if (normalized !== "on" && normalized !== "off") {
        await sendTelegramDirectMessage(
          messageChatId,
          "Use `/filters gemini on` or `/filters gemini off`.",
        );
        return NextResponse.json({ ok: true });
      }
      const saved = await saveUserResumePreferences(userId, {
        ...current,
        enableGeminiSearch: normalized === "on",
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildFiltersMenuMessage(
          saved,
          `Gemini Web Search ${saved.enableGeminiSearch ? "ON" : "OFF"}`,
        ),
        buildFiltersMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    await sendTelegramDirectMessage(
      messageChatId,
      "Unknown `/filters` subcommand. Send `/filters` to open the menu.",
    );
    return NextResponse.json({ ok: true });
  }

  // Handle /resume [subcommand]
  if (
    messageChatId &&
    /^\/resume(?:@\w+)?(?:\s+[\s\S]*)?$/i.test(incomingText)
  ) {
    const userId = await resolveUserIdByChatId(String(messageChatId));
    if (!userId) {
      await sendTelegramDirectMessage(
        messageChatId,
        "Your Telegram Chat ID is not linked to a JobTrack account yet. Send `/id` to get your Chat ID and save it in JobTrack Settings.",
      );
      return NextResponse.json({ ok: true });
    }

    const rest = incomingText.replace(/^\/resume(?:@\w+)?\s*/i, "").trim();
    const current = await getUserResumePreferences(userId);

    if (!rest) {
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(current),
        buildResumeMenuButtons(current),
      );
      return NextResponse.json({ ok: true });
    }

    const firstSpace = rest.search(/\s/);
    const sub = (firstSpace === -1 ? rest : rest.slice(0, firstSpace)).toLowerCase();
    const arg = firstSpace === -1 ? "" : rest.slice(firstSpace).trim();

    if (sub === "reset") {
      const saved = await saveUserResumePreferences(userId, {
        ...DEFAULT_RESUME_PREFERENCES,
        highlightedSkills: [],
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(saved, "Reset to Defaults"),
        buildResumeMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "track") {
      const candidate = arg.toLowerCase() as ResumeTrack;
      if (!RESUME_TRACKS.includes(candidate)) {
        await sendTelegramDirectMessage(
          messageChatId,
          `Choose a track: ${RESUME_TRACKS.map((t) => `\`${t}\``).join(", ")}.\nExample: \`/resume track devops\``,
          buildResumeTrackButtons(current.preferredTrack),
        );
        return NextResponse.json({ ok: true });
      }
      const saved = await saveUserResumePreferences(userId, {
        ...current,
        preferredTrack: candidate,
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(saved, `Track set to ${formatTrackLabel(candidate)}`),
        buildResumeMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "summary") {
      const normalized = arg.toLowerCase();
      if (normalized !== "on" && normalized !== "off") {
        await sendTelegramDirectMessage(
          messageChatId,
          "Use `/resume summary on` or `/resume summary off`.",
        );
        return NextResponse.json({ ok: true });
      }
      const saved = await saveUserResumePreferences(userId, {
        ...current,
        aiSummaryTailoring: normalized === "on",
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(
          saved,
          `AI Summary Tailoring ${saved.aiSummaryTailoring ? "ON" : "OFF"}`,
        ),
        buildResumeMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "headline") {
      if (!arg) {
        await sendTelegramDirectMessage(
          messageChatId,
          "Send `/resume headline <your custom headline>` or `/resume headline clear`.",
        );
        return NextResponse.json({ ok: true });
      }
      const nextHeadline =
        arg.toLowerCase() === "clear" ? null : arg.slice(0, 120);
      const saved = await saveUserResumePreferences(userId, {
        ...current,
        customHeadline: nextHeadline,
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(
          saved,
          nextHeadline ? "Headline Updated" : "Headline Cleared",
        ),
        buildResumeMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "note") {
      if (!arg) {
        await sendTelegramDirectMessage(
          messageChatId,
          "Send `/resume note <instructions for Gemini>` or `/resume note clear`.\nExample: `/resume note Emphasize Docker, CI/CD, and Terraform; keep summary under 2 sentences`",
        );
        return NextResponse.json({ ok: true });
      }
      const nextNote = arg.toLowerCase() === "clear" ? null : arg.slice(0, 400);
      const saved = await saveUserResumePreferences(userId, {
        ...current,
        tailoringNote: nextNote,
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(
          saved,
          nextNote ? "AI Note Updated" : "AI Note Cleared",
        ),
        buildResumeMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    if (sub === "skills") {
      if (!arg) {
        await sendTelegramDirectMessage(
          messageChatId,
          [
            "Manage highlighted skills with:",
            "• `/resume skills Docker, Kubernetes, Terraform` (replace list)",
            "• `/resume skills add AWS`",
            "• `/resume skills remove AWS`",
            "• `/resume skills clear`",
          ].join("\n"),
        );
        return NextResponse.json({ ok: true });
      }

      let nextSkills = [...current.highlightedSkills];
      const lowerArg = arg.toLowerCase();
      if (lowerArg === "clear") {
        nextSkills = [];
      } else if (lowerArg.startsWith("add ")) {
        const toAdd = arg
          .slice(4)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        nextSkills = [...nextSkills, ...toAdd];
      } else if (lowerArg.startsWith("remove ")) {
        const toRemove = new Set(
          arg
            .slice(7)
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
        );
        nextSkills = nextSkills.filter((s) => !toRemove.has(s.toLowerCase()));
      } else {
        nextSkills = arg
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }

      const saved = await saveUserResumePreferences(userId, {
        ...current,
        highlightedSkills: nextSkills.slice(0, 15),
      });
      await sendTelegramDirectMessage(
        messageChatId,
        buildResumeMenuMessage(saved, "Highlighted Skills Updated"),
        buildResumeMenuButtons(saved),
      );
      return NextResponse.json({ ok: true });
    }

    await sendTelegramDirectMessage(
      messageChatId,
      "Unknown `/resume` subcommand. Send `/resume` to open the menu.",
    );
    return NextResponse.json({ ok: true });
  }

  // Handle /minscore [0-100] (or /score [0-100]) to view or update the agent's minimum AI fit score
  if (
    messageChatId &&
    (/^\/(minscore|score)(?:@\w+)?(?:\s+.*)?$/i.test(incomingText))
  ) {
    const userId = await resolveUserIdByChatId(String(messageChatId));
    if (!userId) {
      await sendTelegramDirectMessage(
        messageChatId,
        "Your Telegram Chat ID is not linked to a JobTrack account yet. Send `/id` to get your Chat ID and save it in JobTrack Settings.",
      );
      return NextResponse.json({ ok: true });
    }

    const parts = incomingText.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { agentMinFitScore: true },
      });
      const currentScore = user?.agentMinFitScore ?? 70;
      await sendTelegramDirectMessage(
        messageChatId,
        buildMinScoreMessage(currentScore, false),
        buildMinScoreButtons(currentScore),
      );
      return NextResponse.json({ ok: true });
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
        messageChatId,
        "Please provide a whole number between `0` and `100`, e.g. `/minscore 65`.",
      );
      return NextResponse.json({ ok: true });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { agentMinFitScore: parsedScore },
    });
    revalidateTag(settingsTag(userId));

    await sendTelegramDirectMessage(
      messageChatId,
      buildMinScoreMessage(parsedScore, true),
      buildMinScoreButtons(parsedScore),
    );
    return NextResponse.json({ ok: true });
  }

  // Handle inline button taps: "minscore:<0-100>", "apply:<id>", "save:<id>", or "skip:<id>"
  const cb = update.callback_query;
  if (cb?.id && cb.data && cb.message?.chat?.id) {
    const chatId = String(cb.message.chat.id);
    const messageId = cb.message.message_id;
    const [action, payload] = cb.data.split(":", 2);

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
        return NextResponse.json({ ok: true });
      }

      const userId = await resolveUserIdByChatId(chatId);
      if (!userId) {
        await answerTelegramCallbackQuery(
          cb.id,
          "Your Telegram Chat ID is not linked in JobTrack Settings.",
          true,
        );
        return NextResponse.json({ ok: true });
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
      return NextResponse.json({ ok: true });
    }

    if (
      action === "filters" ||
      action === "filters_seniority" ||
      action === "filters_workmode"
    ) {
      const userId = await resolveUserIdByChatId(chatId);
      if (!userId) {
        await answerTelegramCallbackQuery(
          cb.id,
          "Your Telegram Chat ID is not linked in JobTrack Settings.",
          true,
        );
        return NextResponse.json({ ok: true });
      }

      const current = await getUserResumePreferences(userId);

      if (action === "filters" && payload === "menu") {
        await answerTelegramCallbackQuery(cb.id, "Search filters menu");
        await editTelegramMessage(
          chatId,
          messageId,
          buildFiltersMenuMessage(current),
          buildFiltersMenuButtons(current),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "filters" && payload === "seniority_menu") {
        await answerTelegramCallbackQuery(cb.id, "Toggle seniority levels");
        await editTelegramMessage(
          chatId,
          messageId,
          [
            "*🎓 Select Seniority Levels*",
            "",
            "Tap levels to toggle them on/off. Unselected higher/lower levels are automatically excluded.",
          ].join("\n"),
          buildSeniorityButtons(current.seniorityLevels),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "filters_seniority") {
        const level = payload as SeniorityLevel;
        if (!SENIORITY_LEVELS.includes(level)) {
          await answerTelegramCallbackQuery(cb.id, "Unknown seniority level.");
          return NextResponse.json({ ok: true });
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
          cb.id,
          `${exists ? "Removed" : "Added"} ${formatSeniorityLabel(level)}`,
        );
        await editTelegramMessage(
          chatId,
          messageId,
          [
            "*🎓 Select Seniority Levels*",
            "",
            "Tap levels to toggle them on/off. Unselected higher/lower levels are automatically excluded.",
          ].join("\n"),
          buildSeniorityButtons(saved.seniorityLevels),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "filters" && payload === "workmodes_menu") {
        await answerTelegramCallbackQuery(cb.id, "Toggle work modes");
        await editTelegramMessage(
          chatId,
          messageId,
          [
            "*🏢 Select Work Modes*",
            "",
            "Tap modes to toggle them on/off. Leave none selected to allow all modes.",
          ].join("\n"),
          buildWorkModeButtons(current.workModes),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "filters_workmode") {
        const mode = payload as WorkMode;
        if (!WORK_MODES.includes(mode)) {
          await answerTelegramCallbackQuery(cb.id, "Unknown work mode.");
          return NextResponse.json({ ok: true });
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
          cb.id,
          `${exists ? "Removed" : "Added"} ${formatWorkModeLabel(mode)}`,
        );
        await editTelegramMessage(
          chatId,
          messageId,
          [
            "*🏢 Select Work Modes*",
            "",
            "Tap modes to toggle them on/off. Leave none selected to allow all modes.",
          ].join("\n"),
          buildWorkModeButtons(saved.workModes),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "filters" && payload === "toggle_gemini") {
        const saved = await saveUserResumePreferences(userId, {
          ...current,
          enableGeminiSearch: !current.enableGeminiSearch,
        });
        await answerTelegramCallbackQuery(
          cb.id,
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
        return NextResponse.json({ ok: true });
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
          cb.id,
          "♻️ Search filters reset to defaults",
        );
        await editTelegramMessage(
          chatId,
          messageId,
          buildFiltersMenuMessage(saved, "Reset to Defaults"),
          buildFiltersMenuButtons(saved),
        );
        return NextResponse.json({ ok: true });
      }

      await answerTelegramCallbackQuery(cb.id, "Unknown filters action.");
      return NextResponse.json({ ok: true });
    }

    if (action === "resume" || action === "resume_track") {
      const userId = await resolveUserIdByChatId(chatId);
      if (!userId) {
        await answerTelegramCallbackQuery(
          cb.id,
          "Your Telegram Chat ID is not linked in JobTrack Settings.",
          true,
        );
        return NextResponse.json({ ok: true });
      }

      const current = await getUserResumePreferences(userId);

      if (action === "resume" && payload === "menu") {
        await answerTelegramCallbackQuery(cb.id, "Resume menu");
        await editTelegramMessage(
          chatId,
          messageId,
          buildResumeMenuMessage(current),
          buildResumeMenuButtons(current),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "resume" && payload === "track_menu") {
        await answerTelegramCallbackQuery(cb.id, "Select preferred track");
        await editTelegramMessage(
          chatId,
          messageId,
          [
            "*🎯 Choose Preferred Resume Track*",
            "",
            "Select *Auto* to let Gemini pick the best track per job, or force a specific track for all tailored resumes.",
          ].join("\n"),
          buildResumeTrackButtons(current.preferredTrack),
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "resume_track") {
        const candidate = payload as ResumeTrack;
        if (!RESUME_TRACKS.includes(candidate)) {
          await answerTelegramCallbackQuery(cb.id, "Unknown track.");
          return NextResponse.json({ ok: true });
        }
        const saved = await saveUserResumePreferences(userId, {
          ...current,
          preferredTrack: candidate,
        });
        await answerTelegramCallbackQuery(
          cb.id,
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
        return NextResponse.json({ ok: true });
      }

      if (action === "resume" && payload === "toggle_summary") {
        const saved = await saveUserResumePreferences(userId, {
          ...current,
          aiSummaryTailoring: !current.aiSummaryTailoring,
        });
        await answerTelegramCallbackQuery(
          cb.id,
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
        return NextResponse.json({ ok: true });
      }

      if (action === "resume" && payload === "reset") {
        const saved = await saveUserResumePreferences(userId, {
          ...DEFAULT_RESUME_PREFERENCES,
          highlightedSkills: [],
        });
        await answerTelegramCallbackQuery(
          cb.id,
          "♻️ Resume preferences reset to defaults",
        );
        await editTelegramMessage(
          chatId,
          messageId,
          buildResumeMenuMessage(saved, "Reset to Defaults"),
          buildResumeMenuButtons(saved),
        );
        return NextResponse.json({ ok: true });
      }

      await answerTelegramCallbackQuery(cb.id, "Unknown resume action.");
      return NextResponse.json({ ok: true });
    }

    const applicationId = payload;
    if (
      !applicationId ||
      (action !== "apply" && action !== "save" && action !== "skip")
    ) {
      await answerTelegramCallbackQuery(cb.id, "Unknown action.");
      return NextResponse.json({ ok: true });
    }

    const userId = await resolveUserIdByChatId(chatId);
    if (!userId) {
      await answerTelegramCallbackQuery(
        cb.id,
        "Your Telegram Chat ID is not linked in JobTrack Settings.",
        true,
      );
      return NextResponse.json({ ok: true });
    }

    const app = await prisma.application.findFirst({
      where: { id: applicationId, UserId: userId },
      select: {
        id: true,
        company: true,
        position: true,
        location: true,
        url: true,
        resumeUrl: true,
      },
    });

    if (!app) {
      await answerTelegramCallbackQuery(
        cb.id,
        "This application is no longer in JobTrack.",
      );
      await editTelegramMessage(
        chatId,
        messageId,
        "_This application was already removed from JobTrack._",
        [],
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "apply") {
      await prisma.application.update({
        where: { id: app.id },
        data: {
          status: "Applied",
          appliedAt: new Date(),
          lastStatusChangeDate: new Date(),
        },
      });
      revalidateTag(applicationsTag(userId));

      await answerTelegramCallbackQuery(cb.id, "✅ Marked as Applied!");

      const linkRow: TelegramInlineButton[] = [];
      if (app.url) linkRow.push({ text: "🔗 Open Job", url: app.url });
      if (app.resumeUrl) {
        linkRow.push({ text: "📄 Tailored CV", url: app.resumeUrl });
      }

      const locationSuffix = app.location ? ` (${app.location})` : "";
      await editTelegramMessage(
        chatId,
        messageId,
        [
          `*✅ Applied — ${escapeTelegramMarkdown(app.company)}*`,
          `${escapeTelegramMarkdown(app.position)}${escapeTelegramMarkdown(locationSuffix)}`,
          `Updated in JobTrack on ${formatTodayUtc()}.`,
        ].join("\n"),
        linkRow.length > 0 ? [linkRow] : [],
      );
      return NextResponse.json({ ok: true });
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
      revalidateTag(applicationsTag(userId));

      await answerTelegramCallbackQuery(cb.id, "📌 Saved & pinned in JobTrack!");

      const appUrl =
        process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "") ||
        "https://job-track-five.vercel.app";

      const linkRow: TelegramInlineButton[] = [];
      if (app.url) linkRow.push({ text: "🔗 Open Job", url: app.url });
      if (app.resumeUrl) {
        linkRow.push({ text: "📄 Tailored CV", url: app.resumeUrl });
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
          `*📌 Saved for Later — ${escapeTelegramMarkdown(app.company)}*`,
          `${escapeTelegramMarkdown(app.position)}${escapeTelegramMarkdown(locationSuffix)}`,
          `Pinned under "To Apply" in JobTrack so you can apply later from the site.`,
        ].join("\n"),
        linkRow.length > 0 ? [linkRow, actionRow] : [actionRow],
      );
      return NextResponse.json({ ok: true });
    }

    if (action === "skip") {
      await prisma.application.delete({
        where: { id: app.id },
      });
      revalidateTag(applicationsTag(userId));

      await answerTelegramCallbackQuery(cb.id, "❌ Removed from JobTrack.");
      await editTelegramMessage(
        chatId,
        messageId,
        [
          `*❌ Skipped — ${escapeTelegramMarkdown(app.company)}*`,
          escapeTelegramMarkdown(app.position),
          `Removed from your "To Apply" list.`,
        ].join("\n"),
        [],
      );
      return NextResponse.json({ ok: true });
    }
  }

  return NextResponse.json({ ok: true });
}
