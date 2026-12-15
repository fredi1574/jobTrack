import {
  escapeTelegramMarkdown,
  type TelegramInlineButton,
} from "@/lib/notifications";
import {
  formatSeniorityLabel,
  formatTrackLabel,
  formatWorkModeLabel,
  RESUME_TRACKS,
  SENIORITY_LEVELS,
  WORK_MODES,
  type ResumePreferences,
  type ResumeTrack,
  type SeniorityLevel,
  type WorkMode,
} from "@/lib/resume-preferences";

export const TELEGRAM_BOT_COMMANDS = [
  { command: "search", description: "Run an on-demand job search right now" },
  {
    command: "filters",
    description:
      "View & edit job search criteria (seniority, work modes, roles, locations)",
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

export const MIN_SCORE_PRESETS = [55, 60, 65, 70, 75, 80] as const;

export function formatTodayUtc(): string {
  const d = new Date();
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export function buildMinScoreButtons(
  currentScore: number,
): TelegramInlineButton[][] {
  const buttons: TelegramInlineButton[] = MIN_SCORE_PRESETS.map((score) => ({
    text: score === currentScore ? `• ${score} •` : String(score),
    callback_data: `minscore:${score}`,
  }));
  return [buttons.slice(0, 3), buttons.slice(3)];
}

export function buildMinScoreMessage(
  currentScore: number,
  updated = false,
): string {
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

export function buildResumeMenuMessage(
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

export function buildResumeMenuButtons(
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

export function buildResumeTrackButtons(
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

export function buildFiltersMenuMessage(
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

export function buildFiltersMenuButtons(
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

export function buildSeniorityButtons(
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

export function buildWorkModeButtons(
  selected: WorkMode[],
): TelegramInlineButton[][] {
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

export function updateStringListCommand(
  current: string[],
  arg: string,
): string[] {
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
