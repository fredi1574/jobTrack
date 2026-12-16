import { getServerAuthSession } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|0\.0\.0\.0)/i;

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (PRIVATE_HOST_REGEX.test(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function detectJobSource(hostname: string): string {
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

function extractJsonLdJobPosting(html: string): Record<string, unknown> | null {
  const regex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item && typeof item === "object" && item["@type"] === "JobPosting") {
          return item as Record<string, unknown>;
        }
        if (item && Array.isArray(item["@graph"])) {
          const found = item["@graph"].find(
            (g: Record<string, unknown>) => g?.["@type"] === "JobPosting",
          );
          if (found) return found as Record<string, unknown>;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

function stripHtmlToText(html: string): string {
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
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  return re.exec(html)?.[1]?.trim() || "";
}

function fallbackFromJsonLd(
  ld: Record<string, unknown> | null,
  html: string,
  url: URL,
) {
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() || "";
  const ogTitle = extractMeta(html, "og:title");
  const ogDesc = extractMeta(html, "og:description");

  const hiringOrg = ld?.hiringOrganization as Record<string, unknown> | undefined;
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
    company:
      (typeof hiringOrg?.name === "string" ? hiringOrg.name : "") || "",
    position:
      (typeof ld?.title === "string" ? ld.title : "") || ogTitle || titleTag,
    location:
      locParts ||
      (ld?.jobLocationType === "TELECOMMUTE" ? "Remote" : ""),
    salary: "",
    jobSource: detectJobSource(url.hostname),
    notes: ogDesc || "",
  };
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`extract-url:${session.user.id}`, {
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedUrl = isSafeExternalUrl(body.url || "");
  if (!parsedUrl) {
    return NextResponse.json(
      { error: "Please enter a valid public http(s) job URL." },
      { status: 400 },
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    let html = "";
    try {
      const res = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; JobTrackBot/1.0; +https://jobtrack.app)",
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "follow",
      });
      if (!res.ok) {
        metric("applications.extract_url", 1, { outcome: "fetch_error" });
        return NextResponse.json(
          {
            error: `Could not fetch job page (HTTP ${res.status}). Some sites block automated fetching — you can still fill the fields manually.`,
          },
          { status: 422 },
        );
      }
      html = await res.text();
    } finally {
      clearTimeout(timeout);
    }

    const jsonLd = extractJsonLdJobPosting(html);
    const fallback = fallbackFromJsonLd(jsonLd, html, parsedUrl);

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { geminiApiKeyEncrypted: true },
    });

    let geminiKey = user?.geminiApiKeyEncrypted
      ? decryptSecret(user.geminiApiKeyEncrypted)
      : null;
    const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
    if (!geminiKey && ownerId && session.user.id === ownerId) {
      geminiKey = process.env.GEMINI_API_KEY?.trim() || null;
    }

    if (!geminiKey) {
      metric("applications.extract_url", 1, { outcome: "fallback_no_key" });
      return NextResponse.json({
        data: { ...fallback, url: parsedUrl.toString() },
        usedAi: false,
      });
    }

    const pageText = stripHtmlToText(html).slice(0, 10_000);
    const model = (
      process.env.GEMINI_MODEL || "gemini-2.5-flash"
    ).trim();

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
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      },
    );

    if (!geminiRes.ok) {
      metric("applications.extract_url", 1, { outcome: "fallback_ai_error" });
      return NextResponse.json({
        data: { ...fallback, url: parsedUrl.toString() },
        usedAi: false,
      });
    }

    const geminiJson = await geminiRes.json();
    const rawText =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const extracted = JSON.parse(rawText);

    const salaryDigits =
      typeof extracted.salary === "number"
        ? String(Math.round(extracted.salary))
        : String(extracted.salary || "").replace(/[^\d]/g, "");

    metric("applications.extract_url", 1, { outcome: "success" });
    return NextResponse.json({
      data: {
        company: String(extracted.company || fallback.company || "").trim(),
        position: String(extracted.position || fallback.position || "").trim(),
        location: String(extracted.location || fallback.location || "").trim(),
        salary: salaryDigits,
        jobSource: String(
          extracted.jobSource || fallback.jobSource || "",
        ).trim(),
        notes: String(extracted.notes || fallback.notes || "").trim(),
        url: parsedUrl.toString(),
      },
      usedAi: true,
    });
  } catch (error) {
    console.error("Extract URL error:", error);
    metric("applications.extract_url", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Failed to extract job details from that URL." },
      { status: 500 },
    );
  } finally {
    metric("applications.extract_url.duration_ms", performance.now() - startedAt);
  }
}
