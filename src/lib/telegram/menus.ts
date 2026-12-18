import {
  escapeTelegramHtml,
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
    ? `<b>🎯 Minimum AI Fit Score Updated: ${currentScore}/100</b>`
    : `<b>🎯 Minimum AI Fit Score: ${currentScore}/100</b>`;
  return [
    header,
    "",
    "Only jobs scoring at or above this threshold will be saved to JobTrack and sent to Telegram.",
    "",
    "Tap a preset below, or send <code>/minscore &lt;0-100&gt;</code> (e.g. <code>/minscore 65</code>).",
  ].join("\n");
}

export function buildResumeMenuMessage(
  prefs: ResumePreferences,
  statusBanner?: string,
): string {
  const lines = [
    statusBanner
      ? `<b>📄 Resume Preferences — ${escapeTelegramHtml(statusBanner)}</b>`
      : "<b>📄 Resume Preferences</b>",
    "",
    `• <b>Track:</b> ${escapeTelegramHtml(formatTrackLabel(prefs.preferredTrack))}`,
    `• <b>AI Summary Tailoring:</b> ${prefs.aiSummaryTailoring ? "ON" : "OFF"}`,
    `• <b>Custom Headline:</b> ${prefs.customHeadline ? escapeTelegramHtml(prefs.customHeadline) : "<i>Default (from track)</i>"}`,
    `• <b>Highlighted Skills:</b> ${prefs.highlightedSkills.length > 0 ? escapeTelegramHtml(prefs.highlightedSkills.join(", ")) : "<i>None</i>"}`,
    `• <b>AI Tailoring Note:</b> ${prefs.tailoringNote ? escapeTelegramHtml(prefs.tailoringNote) : "<i>None</i>"}`,
    "",
    "<b>Quick text commands:</b>",
    "<code>/resume headline &lt;text | clear&gt;</code>",
    "<code>/resume skills &lt;a, b, c | add &lt;x&gt; | remove &lt;x&gt; | clear&gt;</code>",
    "<code>/resume note &lt;text | clear&gt;</code>",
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
      ? escapeTelegramHtml(
          prefs.seniorityLevels.map(formatSeniorityLabel).join(", "),
        )
      : "<i>Default (Junior)</i>";
  const workModeText =
    prefs.workModes.length > 0
      ? escapeTelegramHtml(prefs.workModes.map(formatWorkModeLabel).join(", "))
      : "<i>Any (Remote, Hybrid, On-site)</i>";
  const rolesText =
    prefs.targetRoles.length > 0
      ? escapeTelegramHtml(prefs.targetRoles.join(", "))
      : "<i>Default (DevOps, Full-Stack, Backend, Frontend)</i>";
  const excludeText =
    prefs.excludeRoles.length > 0
      ? escapeTelegramHtml(prefs.excludeRoles.join(", "))
      : "<i>Default</i>";
  const locationsText =
    prefs.targetLocations.length > 0
      ? escapeTelegramHtml(prefs.targetLocations.join(", "))
      : "<i>Default (Central Israel + Remote)</i>";

  const lines = [
    statusBanner
      ? `<b>🔍 Job Search Filters — ${escapeTelegramHtml(statusBanner)}</b>`
      : "<b>🔍 Job Search Filters</b>",
    "",
    `• <b>Seniority:</b> ${seniorityText}`,
    `• <b>Work Modes:</b> ${workModeText}`,
    `• <b>Target Roles:</b> ${rolesText}`,
    `• <b>Extra Exclusions:</b> ${excludeText}`,
    `• <b>Locations:</b> ${locationsText}`,
    `• <b>Gemini Web Search:</b> ${prefs.enableGeminiSearch ? "ON" : "OFF"}`,
    "",
    "<b>Quick text commands:</b>",
    "<code>/filters roles &lt;a, b | add &lt;x&gt; | remove &lt;x&gt; | clear&gt;</code>",
    "<code>/filters exclude &lt;a, b | add &lt;x&gt; | remove &lt;x&gt; | clear&gt;</code>",
    "<code>/filters locations &lt;a, b | add &lt;x&gt; | remove &lt;x&gt; | clear&gt;</code>",
    "<code>/filters gemini &lt;on | off&gt;</code>",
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
