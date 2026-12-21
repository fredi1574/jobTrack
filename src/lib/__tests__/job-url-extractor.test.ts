import {
  detectJobSource,
  extractFallbackJobDetails,
  extractJsonLdJobPosting,
  stripHtmlToText,
} from "@/lib/job-url-extractor";
import { describe, expect, it } from "vitest";

describe("job-url-extractor utilities", () => {
  it("detects known job boards from hostname", () => {
    expect(detectJobSource("www.linkedin.com")).toBe("LinkedIn");
    expect(detectJobSource("boards.greenhouse.io")).toBe("Greenhouse");
    expect(detectJobSource("jobs.lever.co")).toBe("Lever");
    expect(detectJobSource("jobs.ashbyhq.com")).toBe("Ashby");
    expect(detectJobSource("acme.myworkdayjobs.com")).toBe("Workday");
    expect(detectJobSource("careers.example.com")).toBe("Company Site");
  });

  it("extracts JobPosting JSON-LD from standalone and @graph blocks", () => {
    const html = `
      <html><head>
        <script type="application/ld+json">
          { "@graph": [{ "@type": "Organization" }, { "@type": "JobPosting", "title": "Staff Engineer", "hiringOrganization": { "name": "Acme" }, "jobLocation": { "address": { "addressLocality": "Tel Aviv", "addressCountry": "IL" } } }] }
        </script>
      </head><body><p>Hello &amp; welcome</p></body></html>
    `;
    const ld = extractJsonLdJobPosting(html);
    expect(ld?.title).toBe("Staff Engineer");

    const fallback = extractFallbackJobDetails(
      ld,
      html,
      new URL("https://boards.greenhouse.io/acme/jobs/123"),
    );
    expect(fallback).toEqual({
      company: "Acme",
      position: "Staff Engineer",
      location: "Tel Aviv, IL",
      salary: "",
      jobSource: "Greenhouse",
      notes: "",
      url: "https://boards.greenhouse.io/acme/jobs/123",
    });
  });

  it("strips scripts, styles, tags, and entities from HTML", () => {
    const html =
      "<style>body{}</style><script>alert(1)</script><h1>Backend &amp; DevOps</h1><p>Remote&nbsp;role</p>";
    expect(stripHtmlToText(html)).toBe("Backend & DevOps Remote role");
  });
});
