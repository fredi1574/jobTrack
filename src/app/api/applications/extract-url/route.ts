import { getServerAuthSession } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { metric } from "@vercel/functions";
import dns from "node:dns/promises";
import net from "node:net";
import { NextRequest, NextResponse } from "next/server";

const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MB cap to prevent OOM

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  const version = net.isIP(ip);
  if (version === 4) {
    return isPrivateIpv4(ip);
  }
  if (version === 6) {
    if (ip === "::" || ip === "::1" || /^0(:0)*:0?1?$/.test(ip)) return true;
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (ip.startsWith("::ffff:")) {
      const suffix = ip.slice("::ffff:".length);
      if (net.isIP(suffix) === 4) {
        return isPrivateIpv4(suffix);
      }
      const hexParts = suffix.split(":");
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isPrivateIpv4(ipv4);
        }
      }
      return true;
    }
    const firstHextet = Number.parseInt(ip.split(":")[0] || "0", 16);
    if (Number.isNaN(firstHextet)) return true;
    if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 (ULA)
    if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 (link-local)
    if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 (multicast)
    return false;
  }
  return true;
}

async function validateSafeExternalUrl(raw: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return null;
  }

  const bareHost = host.replace(/^\[|\]$/g, "");
  if (net.isIP(bareHost)) {
    return isPrivateIp(bareHost) ? null : parsed;
  }

  try {
    const records = await dns.lookup(bareHost, { all: true, verbatim: true });
    if (!records || records.length === 0) return null;
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

async function readTextWithLimit(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) {
    return (await res.text()).slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > maxBytes) {
        chunks.push(value.subarray(0, maxBytes - total));
        total = maxBytes;
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total).toString("utf8");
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

function isJobPostingNode(item: unknown): item is Record<string, unknown> {
  if (!item || typeof item !== "object") return false;
  const typeVal = (item as Record<string, unknown>)["@type"];
  if (typeVal === "JobPosting") return true;
  if (Array.isArray(typeVal) && typeVal.includes("JobPosting")) return true;
  return false;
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
        if (isJobPostingNode(item)) {
          return item;
        }
        if (item && typeof item === "object" && Array.isArray((item as Record<string, unknown>)["@graph"])) {
          const found = ((item as Record<string, unknown>)["@graph"] as unknown[]).find(
            isJobPostingNode,
          );
          if (found) return found;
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
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const forward = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const reverse = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    "i",
  );
  return forward.exec(html)?.[1]?.trim() || reverse.exec(html)?.[1]?.trim() || "";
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

  let currentUrl = await validateSafeExternalUrl(body.url || "");
  if (!currentUrl) {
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
      let res: Response | null = null;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        res = await fetch(currentUrl.toString(), {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; JobTrackBot/1.0; +https://jobtrack.app)",
            Accept: "text/html,application/xhtml+xml",
          },
          redirect: "manual",
        });

        if (res.status >= 300 && res.status < 400) {
          const locationHeader = res.headers.get("location");
          if (!locationHeader || hop === MAX_REDIRECTS) {
            metric("applications.extract_url", 1, { outcome: "redirect_error" });
            return NextResponse.json(
              { error: "Too many redirects while fetching job page." },
              { status: 422 },
            );
          }
          let nextCandidate: string;
          try {
            nextCandidate = new URL(locationHeader, currentUrl).toString();
          } catch {
            return NextResponse.json(
              { error: "Job page redirected to an invalid URL." },
              { status: 400 },
            );
          }
          const validatedNext = await validateSafeExternalUrl(nextCandidate);
          if (!validatedNext) {
            metric("applications.extract_url", 1, { outcome: "blocked_redirect" });
            return NextResponse.json(
              { error: "Job page redirected to a disallowed address." },
              { status: 400 },
            );
          }
          currentUrl = validatedNext;
          continue;
        }
        break;
      }

      if (!res || !res.ok) {
        metric("applications.extract_url", 1, { outcome: "fetch_error" });
        return NextResponse.json(
          {
            error: `Could not fetch job page (HTTP ${res?.status ?? "unknown"}). Some sites block automated fetching — you can still fill the fields manually.`,
          },
          { status: 422 },
        );
      }
      html = await readTextWithLimit(res, MAX_HTML_BYTES);
    } finally {
      clearTimeout(timeout);
    }

    const parsedUrl = currentUrl;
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
      process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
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
      metric("applications.extract_url", 1, { outcome: "fallback_ai_error" });
      return NextResponse.json({
        data: { ...fallback, url: parsedUrl.toString() },
        usedAi: false,
      });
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
      metric("applications.extract_url", 1, { outcome: "fallback_ai_parse_error" });
      return NextResponse.json({
        data: { ...fallback, url: parsedUrl.toString() },
        usedAi: false,
      });
    }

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
