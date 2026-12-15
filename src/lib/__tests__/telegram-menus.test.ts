import { DEFAULT_RESUME_PREFERENCES } from "@/lib/resume-preferences";
import {
  buildFiltersMenuMessage,
  buildMinScoreButtons,
  buildResumeMenuMessage,
  updateStringListCommand,
} from "@/lib/telegram/menus";
import { describe, expect, it } from "vitest";

describe("Telegram menu builders & list commands", () => {
  it("updates string lists via replace, add, remove, and clear", () => {
    expect(updateStringListCommand(["Docker"], "add Kubernetes, AWS")).toEqual([
      "Docker",
      "Kubernetes",
      "AWS",
    ]);
    expect(
      updateStringListCommand(["Docker", "AWS", "Terraform"], "remove aws"),
    ).toEqual(["Docker", "Terraform"]);
    expect(updateStringListCommand(["Docker"], "React, Next.js")).toEqual([
      "React",
      "Next.js",
    ]);
    expect(updateStringListCommand(["Docker"], "clear")).toEqual([]);
  });

  it("highlights the active minscore preset button", () => {
    const rows = buildMinScoreButtons(70);
    const flat = rows.flat();
    expect(flat.find((b) => b.callback_data === "minscore:70")?.text).toBe(
      "• 70 •",
    );
    expect(flat.find((b) => b.callback_data === "minscore:65")?.text).toBe(
      "65",
    );
  });

  it("renders resume and filter menu messages cleanly", () => {
    const resumeMsg = buildResumeMenuMessage(DEFAULT_RESUME_PREFERENCES);
    expect(resumeMsg).toContain("Resume Preferences");
    expect(resumeMsg).toContain("Auto (per job)");

    const filtersMsg = buildFiltersMenuMessage(
      DEFAULT_RESUME_PREFERENCES,
      "Updated",
    );
    expect(filtersMsg).toContain("Job Search Filters — Updated");
  });
});
