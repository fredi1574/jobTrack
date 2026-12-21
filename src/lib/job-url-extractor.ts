import "server-only";

export interface ExtractedJobDetails {
  company: string;
  position: string;
  location: string;
  salary: string;
  jobSource: string;
  notes: string;
  url: string;
}

export function detectJobSource(hostname: string): string {
  const h = hostname.toLowerCase();
  if (h.includes("linkedin.")) return "LinkedIn";
  if (h.includes("greenhouse.io")) return "Greenhouse";
  if (h.includes("lever.co")) return "Lever";
  if (h.includes("ashbyhq.com")) return "Ashby";
  if (h.includes("workday") || h.includes("myworkdayjobs")) return "Workday";
  if (h.includes("comeet.")) return "Comeet";
  if (h.includes("indeed.")) return "Indeed";
  if (h.includes("glassdoor.")) return "Glassdoor";
  return "Company Site";
}

function isJobPostingNode(item: unknown): item is Record<string, unknown> {
  if (!item || typeof item !== "object") return false;
  const typeVal = (item as Record<string, unknown>)["@type"];
  if (typeVal === "JobPosting") return true;
  if (Array.isArray(typeVal) && typeVal.includes("JobPosting")) return true;
  return false;
}

export function extractJsonLdJobPosting(
  html: string,
): Record<string, unknown> | null {
  const regex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (isJobPostingNode(item)) {
          return item;
        }
        if (
          item &&
          typeof item === "object" &&
          Array.isArray((item as Record<string, unknown>)["@graph"])
        ) {
          const found = (
            (item as Record<string, unknown>)["@graph"] as unknown[]
          ).find(isJobPostingNode);
          if (found) return found;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMeta(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const forward = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const reverse = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    "i",
  );
  return (
    forward.exec(html)?.[1]?.trim() || reverse.exec(html)?.[1]?.trim() || ""
  );
}

export function extractFallbackJobDetails(
  ld: Record<string, unknown> | null,
  html: string,
  url: URL,
): ExtractedJobDetails {
  const titleTag =
    /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() || "";
  const ogTitle = extractMeta(html, "og:title");
  const ogDesc = extractMeta(html, "og:description");

  const hiringOrg = ld?.hiringOrganization as
    | Record<string, unknown>
    | undefined;
  const jobLocation = ld?.jobLocation as
    | Record<string, unknown>
    | Array<Record<string, unknown>>
    | undefined;
  const firstLoc = Array.isArray(jobLocation) ? jobLocation[0] : jobLocation;
  const address = firstLoc?.address as Record<string, unknown> | undefined;
  const locParts = [
    address?.addressLocality,
    address?.addressRegion,
    address?.addressCountry,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(", ");

  return {
    company: (typeof hiringOrg?.name === "string" ? hiringOrg.name : "") || "",
    position:
      (typeof ld?.title === "string" ? ld.title : "") || ogTitle || titleTag,
    location:
      locParts || (ld?.jobLocationType === "TELECOMMUTE" ? "Remote" : ""),
    salary: "",
    jobSource: detectJobSource(url.hostname),
    notes: ogDesc || "",
    url: url.toString(),
  };
}

export async function extractJobWithGemini({
  geminiKey,
  html,
  jsonLd,
  parsedUrl,
  fallback,
}: {
  geminiKey: string;
  html: string;
  jsonLd: Record<string, unknown> | null;
  parsedUrl: URL;
  fallback: ExtractedJobDetails;
}): Promise<
  | { ok: true; data: ExtractedJobDetails }
  | { ok: false; outcome: "fallback_ai_error" | "fallback_ai_parse_error" }
> {
  const pageText = stripHtmlToText(html).slice(0, 10_000);
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();

  const prompt = `Extract job posting details from the following webpage content and return a strict JSON object with these exact keys:
{
  "company": "string (company name, empty string if unknown)",
  "position": "string (job title, empty string if unknown)",
  "location": "string (city/country or Remote/Hybrid, empty string if unknown)",
  "salary": "string (numeric annual or monthly salary integer only, e.g. '150000', or empty string if not mentioned)",
  "jobSource": "string (e.g. LinkedIn, Greenhouse, Lever, Ashby, Workday, Company Site)",
  "notes": "string (concise 2-3 sentence summary of key responsibilities and tech stack)"
}

URL: ${parsedUrl.toString()}
${jsonLd ? `JSON-LD JobPosting: ${JSON.stringify(jsonLd).slice(0, 3000)}` : ""}
Page text:
${pageText}`;

  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );

  if (!geminiRes.ok) {
    return { ok: false, outcome: "fallback_ai_error" };
  }

  const geminiJson = await geminiRes.json();
  const rawText = String(
    geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "",
  )
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let extracted: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(rawText);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      extracted = parsed as Record<string, unknown>;
    }
  } catch {
    extracted = null;
  }

  if (!extracted) {
    return { ok: false, outcome: "fallback_ai_parse_error" };
  }

  const salaryDigits =
    typeof extracted.salary === "number"
      ? String(Math.round(extracted.salary))
      : String(extracted.salary || "").replace(/[^\d]/g, "");

  return {
    ok: true,
    data: {
      company: String(extracted.company || fallback.company || "").trim(),
      position: String(extracted.position || fallback.position || "").trim(),
      location: String(extracted.location || fallback.location || "").trim(),
      salary: salaryDigits,
      jobSource: String(extracted.jobSource || fallback.jobSource || "").trim(),
      notes: String(extracted.notes || fallback.notes || "").trim(),
      url: parsedUrl.toString(),
    },
  };
}
