import type { Application } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateChartDataByDate } from "../chart.utils";

function makeApp(appliedAt: Date | null): Application {
  return {
    id: "app-1",
    userId: "user-1",
    company: "Acme",
    position: "Engineer",
    location: "Remote",
    status: "Applied",
    appliedAt,
  } as unknown as Application;
}

describe("generateChartDataByDate", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns an empty array when no valid appliedAt dates exist", () => {
    expect(generateChartDataByDate([])).toEqual([]);
    expect(generateChartDataByDate([makeApp(null)])).toEqual([]);
  });

  it("fills zero-count days between earliest application and today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 0));

    const data = generateChartDataByDate([
      makeApp(new Date(2026, 11, 14, 9, 0, 0)),
      makeApp(new Date(2026, 11, 14, 15, 0, 0)),
      makeApp(new Date(2026, 11, 16, 8, 0, 0)),
    ]);

    expect(data).toEqual([
      { date: "Dec 14", count: 2 },
      { date: "Dec 15", count: 0 },
      { date: "Dec 16", count: 1 },
    ]);
  });

  it("caps chart range to 730 days and includes year when spanning multiple years", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 0));

    const data = generateChartDataByDate([
      makeApp(new Date(2020, 0, 1, 9, 0, 0)),
    ]);

    // 730 days back + end date inclusive = 731 points
    expect(data).toHaveLength(731);
    expect(data[0].date).toMatch(/\d{2}$/);
    expect(data[data.length - 1].date).toMatch(/Dec 16, 26/);
  });

  it("buckets UTC-midnight appliedAt timestamps onto their exact UTC date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-02T12:00:00.000Z"));

    const data = generateChartDataByDate([
      makeApp(new Date("2026-03-01T00:00:00.000Z")),
      makeApp(new Date("2026-03-02T00:00:00.000Z")),
    ]);

    expect(data).toEqual([
      { date: "Mar 1", count: 1 },
      { date: "Mar 2", count: 1 },
    ]);
  });
});
