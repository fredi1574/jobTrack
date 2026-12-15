import {
  getCompanyAvatar,
  getCompanyLogoUrl,
  getMatchScoreBadgeClass,
  parseAgentMatchMeta,
  resolveCompanyDomain,
} from "@/lib/agent-match";
import { formatSalary, normalizeCurrency } from "@/lib/currency";
import { checkRateLimit } from "@/lib/rate-limit";
import { describe, expect, it } from "vitest";

describe("currency helpers", () => {
  it("normalizes supported currencies and falls back to ILS", () => {
    expect(normalizeCurrency("usd")).toBe("USD");
    expect(normalizeCurrency("EUR")).toBe("EUR");
    expect(normalizeCurrency("invalid")).toBe("ILS");
    expect(normalizeCurrency(null)).toBe("ILS");
  });

  it("formats salaries with the selected symbol", () => {
    expect(formatSalary(25000, "ILS")).toBe("₪25,000");
    expect(formatSalary(120000, "USD")).toBe("$120,000");
    expect(formatSalary(75000, "GBP")).toBe("£75,000");
  });
});

describe("agent-match & monogram helpers", () => {
  it("parses AI match score and track from notes", () => {
    const meta = parseAgentMatchMeta(
      "[Agent Match Score: 88/100 | Track: DEVOPS]\nStrong Docker fit",
    );
    expect(meta).toEqual({ score: 88, track: "DEVOPS" });
    expect(parseAgentMatchMeta("Regular manual note")).toBeNull();
    expect(getMatchScoreBadgeClass(90)).toContain("emerald");
    expect(getMatchScoreBadgeClass(75)).toContain("sky");
    expect(getMatchScoreBadgeClass(60)).toContain("amber");
  });

  it("generates deterministic initials for companies", () => {
    const a = getCompanyAvatar("Palo Alto Networks");
    const b = getCompanyAvatar("Palo Alto Networks");
    expect(a.initials).toBe("PA");
    expect(a.className).toBe(b.className);
    expect(getCompanyAvatar("Wix").initials).toBe("WI");
  });

  it("resolves company domains ignoring ATS hosts and builds logo URLs", () => {
    expect(
      resolveCompanyDomain("Wix", "https://boards.greenhouse.io/wix/jobs/123"),
    ).toBe("wix.com");
    expect(
      resolveCompanyDomain("Stripe", "https://stripe.com/jobs/listing/1"),
    ).toBe("stripe.com");
    expect(resolveCompanyDomain("Check Point", null)).toBe("checkpoint.com");
    expect(getCompanyLogoUrl("Monday.com", null)).toContain("monday.com");
  });
});

describe("in-memory rate limiter", () => {
  it("allows up to limit requests and blocks subsequent ones", async () => {
    const key = `test-rl-${Date.now()}`;
    const r1 = await checkRateLimit(key, { limit: 2, windowMs: 10_000 });
    const r2 = await checkRateLimit(key, { limit: 2, windowMs: 10_000 });
    const r3 = await checkRateLimit(key, { limit: 2, windowMs: 10_000 });

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });
});
