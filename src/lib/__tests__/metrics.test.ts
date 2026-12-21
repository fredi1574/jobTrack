import { computeDashboardKpis, computeStatisticsMetrics } from "@/lib/metrics";
import { describe, expect, it } from "vitest";

describe("dashboard and statistics metrics", () => {
  it("computes dashboard KPI counts and interview rate excluding To Apply", () => {
    const now = new Date("2026-12-21T12:00:00.000Z").getTime();
    const apps = [
      { status: "To Apply", appliedAt: new Date("2026-12-20T10:00:00.000Z") },
      { status: "Applied", appliedAt: new Date("2026-12-19T10:00:00.000Z") },
      { status: "Assessment", appliedAt: new Date("2026-12-01T10:00:00.000Z") },
      { status: "Interview", appliedAt: new Date("2026-12-18T10:00:00.000Z") },
      { status: "Offer", appliedAt: new Date("2026-11-15T10:00:00.000Z") },
    ];

    const kpis = computeDashboardKpis(apps, now);
    expect(kpis).toEqual({
      total: 5,
      toApply: 1,
      active: 2,
      interviews: 1,
      offers: 1,
      addedThisWeek: 3,
      interviewRate: 50, // (1 interview + 1 offer) / 4 applied-or-beyond
    });
  });

  it("computes statistics funnel metrics including historical interviews and average salary", () => {
    const apps = [
      { id: "1", status: "To Apply", interviewDate: null, salary: null },
      { id: "2", status: "Applied", interviewDate: null, salary: 100000 },
      { id: "3", status: "Rejected", interviewDate: null, salary: 120000 }, // historically interviewed
      { id: "4", status: "Offer", interviewDate: null, salary: 140000 },
    ];

    const metrics = computeStatisticsMetrics(apps, new Set(["3"]), "USD");
    expect(metrics.total).toBe(4);
    expect(metrics.appliedOrBeyondCount).toBe(3);
    expect(metrics.progressedCount).toBe(2);
    expect(metrics.interviewCount).toBe(2);
    expect(metrics.offerCount).toBe(1);
    expect(metrics.responseRate).toBe("67%");
    expect(metrics.interviewRate).toBe("67%");
    expect(metrics.offerRate).toBe("33%");
    expect(metrics.avgSalary).toContain("120,000");
  });

  it("returns zeroed statistics for empty list", () => {
    const metrics = computeStatisticsMetrics([], new Set(), "ILS");
    expect(metrics.total).toBe(0);
    expect(metrics.responseRate).toBe("0%");
    expect(metrics.avgSalary).toBeNull();
  });
});
