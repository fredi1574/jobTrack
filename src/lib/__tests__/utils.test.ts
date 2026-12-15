import { ensureUrlProtocol, parseDateString } from "@/lib/utils";
import { describe, expect, it } from "vitest";

describe("ensureUrlProtocol", () => {
  it("returns null for empty or whitespace strings", () => {
    expect(ensureUrlProtocol("")).toBeNull();
    expect(ensureUrlProtocol("   ")).toBeNull();
    expect(ensureUrlProtocol(null)).toBeNull();
    expect(ensureUrlProtocol(undefined)).toBeNull();
  });

  it("prepends https:// when protocol is missing", () => {
    expect(ensureUrlProtocol("example.com/jobs/1")).toBe(
      "https://example.com/jobs/1",
    );
  });

  it("preserves valid http and https URLs", () => {
    expect(ensureUrlProtocol("https://boards.greenhouse.io/wix")).toBe(
      "https://boards.greenhouse.io/wix",
    );
    expect(ensureUrlProtocol("http://localhost:3000/test")).toBe(
      "http://localhost:3000/test",
    );
  });

  it("rejects dangerous or non-http(s) protocols", () => {
    expect(ensureUrlProtocol("javascript:alert(1)")).toBeNull();
    expect(ensureUrlProtocol("data:text/html,<h1>hi</h1>")).toBeNull();
    expect(ensureUrlProtocol("ftp://files.example.com/resume.pdf")).toBeNull();
    expect(ensureUrlProtocol("mailto:test@example.com")).toBeNull();
  });
});

describe("parseDateString", () => {
  it("parses ISO YYYY-MM-DD dates as UTC midnight", () => {
    const d = parseDateString("2026-03-15");
    expect(d?.toISOString()).toBe("2026-03-15T00:00:00.000Z");
  });

  it("parses DD/MM/YYYY and DD-MM-YYYY dates", () => {
    expect(parseDateString("25/12/2025")?.toISOString()).toBe(
      "2025-12-25T00:00:00.000Z",
    );
    expect(parseDateString("05-01-2026")?.toISOString()).toBe(
      "2026-01-05T00:00:00.000Z",
    );
  });

  it("rejects impossible calendar dates and out-of-range years", () => {
    expect(parseDateString("2026-02-30")).toBeNull();
    expect(parseDateString("31/04/2026")).toBeNull();
    expect(parseDateString("1980-01-01")).toBeNull();
    expect(parseDateString("not-a-date")).toBeNull();
    expect(parseDateString("")).toBeNull();
  });
});
