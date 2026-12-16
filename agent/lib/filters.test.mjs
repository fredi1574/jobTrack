import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESUME_PREFERENCES,
  exceedsSeniorityYearsRequirement,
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

  it("filters out jobs whose description requires too many years of experience", () => {
    const jobs = [
      {
        company: "Wiz",
        position: "DevOps Engineer",
        location: "Tel Aviv, Israel",
        url: "https://wiz.io/1",
        jobSource: "Greenhouse",
        description: "Requirements: 5+ years of DevOps experience with AWS and Terraform.",
        isIsraeliCompany: true,
      },
      {
        company: "Monday",
        position: "Full Stack Developer",
        location: "Tel Aviv, Israel",
        url: "https://monday.com/1",
        jobSource: "Greenhouse",
        description: "Looking for 4-6 years of software engineering experience.",
        isIsraeliCompany: true,
      },
      {
        company: "Fiverr",
        position: "Software Engineer",
        location: "Tel Aviv, Israel",
        url: "https://fiverr.com/1",
        jobSource: "Greenhouse",
        description: "We have 20+ years of experience in the industry. 1-3 years of experience with Node.js required.",
        isIsraeliCompany: true,
      },
    ];

    // Default (junior) caps at 3 years -> only Fiverr passes
    const juniorFiltered = filterJobsForUser(jobs, DEFAULT_RESUME_PREFERENCES);
    expect(juniorFiltered.map((j) => j.url)).toEqual(["https://fiverr.com/1"]);

    // Mid-level caps at 4 years -> Monday (4-6) and Fiverr pass, Wiz (5+) excluded
    const midFiltered = filterJobsForUser(jobs, {
      ...DEFAULT_RESUME_PREFERENCES,
      seniorityLevels: ["junior", "mid"],
    });
    expect(midFiltered.map((j) => j.url)).toEqual([
      "https://monday.com/1",
      "https://fiverr.com/1",
    ]);

    // Senior has no years cap -> all pass
    const seniorFiltered = filterJobsForUser(jobs, {
      ...DEFAULT_RESUME_PREFERENCES,
      seniorityLevels: ["senior"],
    });
    expect(seniorFiltered.map((j) => j.url)).toHaveLength(3);

    expect(
      exceedsSeniorityYearsRequirement("Minimum 4 years of production experience", ["junior"]),
    ).toBe(true);
    expect(
      exceedsSeniorityYearsRequirement("At least 2 years of hands-on experience", ["junior"]),
    ).toBe(false);
  });
});
