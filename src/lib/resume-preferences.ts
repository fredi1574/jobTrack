import { z } from "zod";

export const RESUME_TRACKS = [
  "auto",
  "devops",
  "fullstack",
  "backend",
  "frontend",
] as const;

export type ResumeTrack = (typeof RESUME_TRACKS)[number];

export interface ResumePreferences {
  preferredTrack: ResumeTrack;
  aiSummaryTailoring: boolean;
  customHeadline: string | null;
  highlightedSkills: string[];
  tailoringNote: string | null;
  targetRoles: string[];
  excludeRoles: string[];
  targetLocations: string[];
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
});

export function normalizeResumePreferences(raw: unknown): ResumePreferences {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_RESUME_PREFERENCES,
      highlightedSkills: [],
      targetRoles: [],
      excludeRoles: [],
      targetLocations: [],
    };
  }
  const parsed = resumePreferencesSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ...DEFAULT_RESUME_PREFERENCES,
      highlightedSkills: [],
      targetRoles: [],
      excludeRoles: [],
      targetLocations: [],
    };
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
