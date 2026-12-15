import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESUME_PREFERENCES,
  filterJobsForUser,
  prioritizeAndBalanceCandidates,
} from "./filters.mjs";

describe("agent job filters", () => {
  const sampleJobs = [
    {
      company: "Wix",
      position: "Junior Full Stack Engineer",
      location: "Tel Aviv, Israel",
      url: "https://wix.com/1",
      jobSource: "Greenhouse",
      description: "React and Node.js role",
      isIsraeliCompany: true,
    },
    {
      company: "Wix",
      position: "Senior Staff Backend Engineer",
      location: "Tel Aviv, Israel",
      url: "https://wix.com/2",
      jobSource: "Greenhouse",
      description: "Senior role",
      isIsraeliCompany: true,
    },
    {
      company: "Stripe",
      position: "Software Engineer",
      location: "Remote - US Only",
      url: "https://stripe.com/1",
      jobSource: "Greenhouse",
      description: "US remote role",
      isIsraeliCompany: false,
    },
    {
      company: "Deel",
      position: "DevOps Engineer",
      location: "Remote",
      url: "https://deel.com/1",
      jobSource: "Ashby",
      description: "Kubernetes and Terraform",
      isIsraeliCompany: true,
    },
  ];

  it("filters out senior roles and US-only remote roles by default for Israel-focused junior search", () => {
    const filtered = filterJobsForUser(sampleJobs, DEFAULT_RESUME_PREFERENCES);
    expect(filtered.map((j) => j.url)).toEqual([
      "https://wix.com/1",
      "https://deel.com/1",
    ]);
  });

  it("allows senior roles when seniorityLevels includes senior", () => {
    const filtered = filterJobsForUser(sampleJobs, {
      ...DEFAULT_RESUME_PREFERENCES,
      seniorityLevels: ["junior", "senior"],
    });
    expect(filtered.map((j) => j.url)).toEqual([
      "https://wix.com/1",
      "https://deel.com/1",
    ]);
    // Staff is still excluded unless lead is also selected
    const withLead = filterJobsForUser(sampleJobs, {
      ...DEFAULT_RESUME_PREFERENCES,
      seniorityLevels: ["senior", "lead"],
    });
    expect(withLead.map((j) => j.url)).toContain("https://wix.com/2");
  });

  it("balances candidates round-robin across job sources", () => {
    const balanced = prioritizeAndBalanceCandidates(
      [
        { ...sampleJobs[0], jobSource: "Greenhouse" },
        { ...sampleJobs[0], url: "https://wix.com/3", jobSource: "Greenhouse" },
        { ...sampleJobs[3], jobSource: "Ashby" },
      ],
      DEFAULT_RESUME_PREFERENCES,
      3,
    );
    expect(balanced.map((j) => j.jobSource)).toEqual([
      "Greenhouse",
      "Ashby",
      "Greenhouse",
    ]);
  });
});
