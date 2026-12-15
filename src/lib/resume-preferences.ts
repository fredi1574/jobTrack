import { z } from "zod";

export const RESUME_TRACKS = [
  "auto",
  "devops",
  "fullstack",
  "backend",
  "frontend",
] as const;

export type ResumeTrack = (typeof RESUME_TRACKS)[number];

export const SENIORITY_LEVELS = [
  "intern",
  "junior",
  "mid",
  "senior",
  "lead",
] as const;

export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number];

export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;

export type WorkMode = (typeof WORK_MODES)[number];

export interface ResumePreferences {
  preferredTrack: ResumeTrack;
  aiSummaryTailoring: boolean;
  customHeadline: string | null;
  highlightedSkills: string[];
  tailoringNote: string | null;
  targetRoles: string[];
  excludeRoles: string[];
  targetLocations: string[];
  seniorityLevels: SeniorityLevel[];
  workModes: WorkMode[];
  enableGeminiSearch: boolean;
  notifyOnEmpty: boolean;
}

export const DEFAULT_RESUME_PREFERENCES: ResumePreferences = {
  preferredTrack: "auto",
  aiSummaryTailoring: true,
  customHeadline: null,
  highlightedSkills: [],
  tailoringNote: null,
  targetRoles: [],
  excludeRoles: [],
  targetLocations: [],
  seniorityLevels: [],
  workModes: [],
  enableGeminiSearch: false,
  notifyOnEmpty: false,
};

function dedupeStringList(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export const resumePreferencesSchema = z.object({
  preferredTrack: z.enum(RESUME_TRACKS).default("auto"),
  aiSummaryTailoring: z.boolean().default(true),
  customHeadline: z
    .string()
    .trim()
    .max(120, "Custom headline must be 120 characters or fewer.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  highlightedSkills: z
    .array(z.string().trim().min(1).max(40))
    .max(15, "You can highlight at most 15 skills.")
    .default([])
    .transform(dedupeStringList),
  tailoringNote: z
    .string()
    .trim()
    .max(400, "AI tailoring note must be 400 characters or fewer.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  targetRoles: z
    .array(z.string().trim().min(1).max(60))
    .max(20, "At most 20 target role keywords.")
    .default([])
    .transform(dedupeStringList),
  excludeRoles: z
    .array(z.string().trim().min(1).max(60))
    .max(20, "At most 20 excluded role keywords.")
    .default([])
    .transform(dedupeStringList),
  targetLocations: z
    .array(z.string().trim().min(1).max(60))
    .max(20, "At most 20 target locations.")
    .default([])
    .transform(dedupeStringList),
  seniorityLevels: z
    .array(z.enum(SENIORITY_LEVELS))
    .max(SENIORITY_LEVELS.length)
    .default([])
    .transform((items) => Array.from(new Set(items))),
  workModes: z
    .array(z.enum(WORK_MODES))
    .max(WORK_MODES.length)
    .default([])
    .transform((items) => Array.from(new Set(items))),
  enableGeminiSearch: z.boolean().default(false),
  notifyOnEmpty: z.boolean().default(false),
});

export function normalizeResumePreferences(raw: unknown): ResumePreferences {
  const emptyDefaults = (): ResumePreferences => ({
    ...DEFAULT_RESUME_PREFERENCES,
    highlightedSkills: [],
    targetRoles: [],
    excludeRoles: [],
    targetLocations: [],
    seniorityLevels: [],
    workModes: [],
  });
  if (!raw || typeof raw !== "object") {
    return emptyDefaults();
  }
  const parsed = resumePreferencesSchema.safeParse(raw);
  if (!parsed.success) {
    return emptyDefaults();
  }
  return parsed.data;
}

export function formatTrackLabel(track: ResumeTrack): string {
  switch (track) {
    case "auto":
      return "Auto (per job)";
    case "devops":
      return "DevOps";
    case "fullstack":
      return "Full-Stack";
    case "backend":
      return "Backend";
    case "frontend":
      return "Frontend";
  }
}

export function formatSeniorityLabel(level: SeniorityLevel): string {
  switch (level) {
    case "intern":
      return "Intern / Student";
    case "junior":
      return "Junior (0–2y)";
    case "mid":
      return "Mid-Level (2–4y)";
    case "senior":
      return "Senior (5+y)";
    case "lead":
      return "Lead / Staff";
  }
}

export function formatWorkModeLabel(mode: WorkMode): string {
  switch (mode) {
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    case "onsite":
      return "On-site";
  }
}
