import {
  DEFAULT_RESUME_PREFERENCES,
  normalizeResumePreferences,
  resumePreferencesSchema,
} from "@/lib/resume-preferences";
import { describe, expect, it } from "vitest";

describe("resumePreferencesSchema & normalizeResumePreferences", () => {
  it("returns defaults for null, undefined, or malformed input", () => {
    expect(normalizeResumePreferences(null)).toEqual(DEFAULT_RESUME_PREFERENCES);
    expect(normalizeResumePreferences(undefined)).toEqual(
      DEFAULT_RESUME_PREFERENCES,
    );
    expect(normalizeResumePreferences({ preferredTrack: "invalid" })).toEqual(
      DEFAULT_RESUME_PREFERENCES,
    );
  });

  it("deduplicates string lists case-insensitively and trims whitespace", () => {
    const parsed = resumePreferencesSchema.parse({
      preferredTrack: "devops",
      highlightedSkills: ["Docker", " docker ", "Kubernetes", "DOCKER"],
      targetRoles: ["DevOps", "devops", "SRE"],
      customHeadline: "   ",
      tailoringNote: "  Emphasize CI/CD  ",
      seniorityLevels: ["junior", "junior", "mid"],
    });

    expect(parsed.preferredTrack).toBe("devops");
    expect(parsed.highlightedSkills).toEqual(["Docker", "Kubernetes"]);
    expect(parsed.targetRoles).toEqual(["DevOps", "SRE"]);
    expect(parsed.customHeadline).toBeNull();
    expect(parsed.tailoringNote).toBe("Emphasize CI/CD");
    expect(parsed.seniorityLevels).toEqual(["junior", "mid"]);
  });

  it("enforces max list lengths", () => {
    const tooManySkills = Array.from({ length: 16 }, (_, i) => `Skill${i}`);
    const res = resumePreferencesSchema.safeParse({
      highlightedSkills: tooManySkills,
    });
    expect(res.success).toBe(false);
  });
});
