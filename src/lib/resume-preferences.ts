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
}

export const DEFAULT_RESUME_PREFERENCES: ResumePreferences = {
  preferredTrack: "auto",
  aiSummaryTailoring: true,
  customHeadline: null,
  highlightedSkills: [],
  tailoringNote: null,
};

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
    .transform((skills) => {
      const seen = new Set<string>();
      const deduped: string[] = [];
      for (const s of skills) {
        const clean = s.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        deduped.push(clean);
      }
      return deduped;
    }),
  tailoringNote: z
    .string()
    .trim()
    .max(400, "AI tailoring note must be 400 characters or fewer.")
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export function normalizeResumePreferences(raw: unknown): ResumePreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_RESUME_PREFERENCES, highlightedSkills: [] };
  }
  const parsed = resumePreferencesSchema.safeParse(raw);
  if (!parsed.success) {
    return { ...DEFAULT_RESUME_PREFERENCES, highlightedSkills: [] };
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
