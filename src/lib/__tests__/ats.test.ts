import { detectSupportedAts, getAtsDisplayName } from "@/lib/ats";
import { describe, expect, it } from "vitest";

describe("ats detection", () => {
  it("detects Greenhouse, Lever, and Ashby URLs", () => {
    expect(detectSupportedAts("https://boards.greenhouse.io/acme/jobs/123")).toBe(
      "greenhouse",
    );
    expect(detectSupportedAts("https://jobs.lever.co/acme/abc-123")).toBe(
      "lever",
    );
    expect(detectSupportedAts("https://jobs.ashbyhq.com/acme/role-1")).toBe(
      "ashby",
    );
  });

  it("returns null for LinkedIn, Workday, and invalid URLs", () => {
    expect(
      detectSupportedAts("https://www.linkedin.com/jobs/view/123456"),
    ).toBeNull();
    expect(
      detectSupportedAts("https://acme.wd1.myworkdayjobs.com/en-US/careers"),
    ).toBeNull();
    expect(detectSupportedAts("not-a-url")).toBeNull();
    expect(detectSupportedAts(null)).toBeNull();
  });

  it("rejects spoofed subdomains, substring lookalikes, and non-http protocols", () => {
    expect(detectSupportedAts("https://clever.com/careers/123")).toBeNull();
    expect(detectSupportedAts("https://deliver.co/jobs/456")).toBeNull();
    expect(
      detectSupportedAts("https://greenhouse.io.attacker.com/jobs/1"),
    ).toBeNull();
    expect(
      detectSupportedAts("https://evil-lever.co/acme/abc-123"),
    ).toBeNull();
    expect(detectSupportedAts("ftp://jobs.lever.co/acme/abc-123")).toBeNull();
  });

  it("formats display names", () => {
    expect(getAtsDisplayName("greenhouse")).toBe("Greenhouse");
    expect(getAtsDisplayName("lever")).toBe("Lever");
    expect(getAtsDisplayName("ashby")).toBe("Ashby");
  });
});
