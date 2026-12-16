import { afterEach, describe, expect, it, vi } from "vitest";
import { getDaysSince } from "../date.utils";
import { formatDate, getUserTimeZone } from "../time.utils";

describe("date and time utilities", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("computes whole days since a past date or ISO string", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T12:00:00.000Z"));

    expect(getDaysSince("2026-12-11T12:00:00.000Z")).toBe(5);
    expect(getDaysSince(new Date("2026-12-15T10:00:00.000Z"))).toBe(1);
    expect(getDaysSince("2026-12-16T11:00:00.000Z")).toBe(0);
  });

  it("returns 0 for future or invalid dates", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T12:00:00.000Z"));

    expect(getDaysSince("2026-12-20T00:00:00.000Z")).toBe(0);
    expect(getDaysSince("not-a-date")).toBe(0);
  });

  it("formats dates with default and custom format strings", () => {
    const sample = new Date(2026, 11, 16, 14, 30);
    expect(formatDate(sample)).toBe("16/12/2026 14:30");
    expect(formatDate(sample, "yyyy-MM-dd")).toBe("2026-12-16");
  });

  it("returns a non-empty IANA timezone string", () => {
    expect(getUserTimeZone().length).toBeGreaterThan(0);
  });
});
