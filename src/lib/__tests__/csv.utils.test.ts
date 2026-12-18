import type { Application } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { prepareApplicationsForCsv } from "../csv.utils";

function makeApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: "app-1",
    userId: "user-1",
    company: "Acme",
    position: "Frontend Engineer",
    location: "Tel Aviv",
    url: "https://acme.example/jobs/1",
    status: "Applied",
    notes: "Referred by Alice",
    jobSource: "LinkedIn",
    salary: 28000,
    interviewDate: new Date(2026, 11, 20, 10, 15),
    appliedAt: new Date(2026, 11, 10, 9, 0),
    createdAt: new Date(2026, 11, 10, 9, 0),
    updatedAt: new Date(2026, 11, 10, 9, 0),
    resumeUrl: null,
    resumeName: null,
    coverLetter: null,
    aiScore: null,
    aiSummary: null,
    ...overrides,
  } as Application;
}

describe("prepareApplicationsForCsv", () => {
  it("maps application fields and formats dates for CSV export", () => {
    const rows = prepareApplicationsForCsv([makeApplication()]);
    expect(rows).toEqual([
      {
        company: "Acme",
        position: "Frontend Engineer",
        location: "Tel Aviv",
        url: "https://acme.example/jobs/1",
        status: "Applied",
        notes: "Referred by Alice",
        jobSource: "LinkedIn",
        salary: 28000,
        interviewDate: "20/12/2026 10:15",
        appliedAt: "2026-12-10",
      },
    ]);
  });

  it("replaces nullable fields with empty strings", () => {
    const rows = prepareApplicationsForCsv([
      makeApplication({
        url: null,
        notes: null,
        jobSource: null,
        salary: null,
        interviewDate: null,
        appliedAt: null as unknown as Date,
      }),
    ]);

    expect(rows[0]).toMatchObject({
      url: "",
      notes: "",
      jobSource: "",
      salary: "",
      interviewDate: "",
      appliedAt: "",
    });
  });

  it("preserves exact UTC calendar day for UTC-midnight appliedAt dates", () => {
    const rows = prepareApplicationsForCsv([
      makeApplication({
        appliedAt: new Date("2026-03-01T00:00:00.000Z"),
      }),
    ]);

    expect(rows[0]?.appliedAt).toBe("2026-03-01");
  });
});
