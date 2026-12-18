import {
  getDaysSinceUpdate,
  isApplicationStale,
} from "@/lib/stale-applications";
import { describe, expect, it } from "vitest";

describe("stale-applications", () => {
  const now = new Date("2026-12-16T12:00:00Z");

  it("marks Applied applications older than 7 days as stale", () => {
    expect(
      isApplicationStale(
        {
          status: "Applied",
          appliedAt: new Date("2026-12-01T12:00:00Z"),
          lastStatusChangeDate: new Date("2026-12-08T12:00:00Z"),
        },
        now,
      ),
    ).toBe(true);
  });

  it("does not mark recent Applied applications as stale", () => {
    expect(
      isApplicationStale(
        {
          status: "Applied",
          appliedAt: new Date("2026-12-12T12:00:00Z"),
          lastStatusChangeDate: new Date("2026-12-12T12:00:00Z"),
        },
        now,
      ),
    ).toBe(false);
  });

  it("marks Assessment and Interview applications older than 7 days as stale", () => {
    expect(
      isApplicationStale(
        {
          status: "Assessment",
          appliedAt: new Date("2026-12-01T12:00:00Z"),
          lastStatusChangeDate: new Date("2026-12-08T12:00:00Z"),
        },
        now,
      ),
    ).toBe(true);
    expect(
      isApplicationStale(
        {
          status: "Interview",
          appliedAt: new Date("2026-12-01T12:00:00Z"),
          lastStatusChangeDate: new Date("2026-12-08T12:00:00Z"),
        },
        now,
      ),
    ).toBe(true);
  });

  it("ignores terminal statuses like Offer or Rejected", () => {
    expect(
      isApplicationStale(
        {
          status: "Offer",
          appliedAt: new Date("2026-11-01T12:00:00Z"),
          lastStatusChangeDate: new Date("2026-11-01T12:00:00Z"),
        },
        now,
      ),
    ).toBe(false);
  });

  it("computes days since last update accurately", () => {
    expect(
      getDaysSinceUpdate(
        {
          appliedAt: new Date("2026-12-01T12:00:00Z"),
          lastStatusChangeDate: new Date("2026-12-06T12:00:00Z"),
        },
        now,
      ),
    ).toBe(10);
  });
});
