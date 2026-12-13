#!/usr/bin/env node
/**
 * JobTrack Autonomous Job-Discovery & Tailored-Resume Agent
 *
 * Designed for GitHub Actions (daily schedule) or local runs:
 *   node agent/discover-jobs.mjs --dry-run
 *   node agent/discover-jobs.mjs --max 5
 *
 * Required env vars:
 *   JOBTRACK_BASE_URL   e.g. https://your-jobtrack.vercel.app
 *   JOBTRACK_API_KEY    Bearer token matching JobTrack's JOBTRACK_API_KEY
 *   GEMINI_API_KEY      Google Gemini API key for Search Grounding + scoring/tailoring
 *
 * Optional env vars:
 *   BLOB_READ_WRITE_TOKEN   Vercel Blob token to upload & attach tailored PDF resumes
 *   MAX_JOBS_PER_RUN        Max new jobs to log per run (default: 5)
 *   MIN_FIT_SCORE           Minimum AI fit score 0-100 to queue (default: 70)
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Load local .env if present (no-op in GitHub Actions)
function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadLocalEnv();

const cliArgs = process.argv.slice(2);
const DRY_RUN = cliArgs.includes("--dry-run") || process.env.DRY_RUN === "true";
const NOTIFY_ON_EMPTY = process.env.NOTIFY_ON_EMPTY === "true";
const TARGET_USER_ID = (process.env.TARGET_USER_ID || "").trim();
const maxIdx = cliArgs.indexOf("--max");
const MAX_JOBS = Number(
  (maxIdx !== -1 ? cliArgs[maxIdx + 1] : null) ||
    process.env.MAX_JOBS_PER_RUN ||
    5,
);
const RAW_MIN_FIT_SCORE_OVERRIDE = (process.env.MIN_FIT_SCORE || "").trim();
const CACHE_TTL_DAYS = 14;
const SCORED_CACHE_PATH = path.resolve(
  process.cwd(),
  "agent/.cache/scored-jobs.json",
);

const BASE_URL = (process.env.JOBTRACK_BASE_URL || "http://localhost:3000")
  .trim()
  .replace(/\/+$/, "");
const API_KEY = process.env.JOBTRACK_API_KEY?.trim();
const RUNNER_SECRET = process.env.JOBTRACK_RUNNER_SECRET?.trim();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
const GEMINI_MODEL = (
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
).trim();
const ENABLE_GEMINI_SEARCH = process.env.ENABLE_GEMINI_SEARCH === "true";
const BLOB_TOKEN = process.env.BLOB_READ_WRITE_TOKEN?.trim();

// Public Greenhouse boards for top Israeli & remote-friendly tech companies
const GREENHOUSE_BOARDS = [
  { slug: "monday", company: "Monday.com" },
  { slug: "wix", company: "Wix" },
  { slug: "appsflyer", company: "AppsFlyer" },
  { slug: "gongio", company: "Gong" },
  { slug: "snyk", company: "Snyk" },
  { slug: "melio", company: "Melio" },
  { slug: "fiverr", company: "Fiverr" },
  { slug: "riskified", company: "Riskified" },
  { slug: "payoneer", company: "Payoneer" },
  { slug: "sentinelone", company: "SentinelOne" },
  { slug: "torq", company: "Torq" },
  { slug: "cyera", company: "Cyera" },
  { slug: "redis", company: "Redis" },
  { slug: "jfrog", company: "JFrog" },
  { slug: "fireblocks", company: "Fireblocks" },
  { slug: "hibob", company: "HiBob" },
  { slug: "honeybook", company: "HoneyBook" },
  { slug: "lusha", company: "Lusha" },
  { slug: "starkware", company: "StarkWare" },
  { slug: "elementor", company: "Elementor" },
  { slug: "taboola", company: "Taboola" },
  { slug: "pagaya", company: "Pagaya" },
  { slug: "similarweb", company: "Similarweb" },
  { slug: "vercel", company: "Vercel" },
  { slug: "cloudflare", company: "Cloudflare" },
  { slug: "datadog", company: "Datadog" },
  { slug: "stripe", company: "Stripe" },
];

// Public Lever boards (free JSON API)
const LEVER_BOARDS = [
  { slug: "forter", company: "Forter" },
  { slug: "armis", company: "Armis" },
  { slug: "orca-security", company: "Orca Security" },
  { slug: "brightdata", company: "Bright Data" },
  { slug: "bigid", company: "BigID" },
  { slug: "island", company: "Island" },
  { slug: "drata", company: "Drata" },
  { slug: "tailscale", company: "Tailscale" },
];

// Public Ashby boards (free JSON API)
const ASHBY_BOARDS = [
  { slug: "deel", company: "Deel" },
  { slug: "wiz", company: "Wiz" },
  { slug: "supabase", company: "Supabase" },
  { slug: "posthog", company: "PostHog" },
  { slug: "linear", company: "Linear" },
  { slug: "elevenlabs", company: "ElevenLabs" },
  { slug: "replit", company: "Replit" },
];

const LINKEDIN_QUERIES = [
  { keywords: "Junior DevOps Engineer", location: "Israel" },
  { keywords: "Junior Full Stack Developer", location: "Israel" },
  { keywords: "Software Engineer React Node", location: "Tel Aviv, Israel" },
];

const INCLUDE_ROLE_RE =
  /\b(devops|dev\s*ops|infrastructure|infra|sre|site\s*reliability|platform|automation|full[\s-]?stack|fullstack|frontend|front[\s-]?end|backend|back[\s-]?end|software\s+engineer|software\s+developer|web\s+developer|react|next\.?js|node\.?js|python)\b/i;

const EXCLUDE_ROLE_RE =
  /\b(senior|sr\.?|staff|principal|lead|manager|director|vp|head\s+of|architect|intern|internship|student|unpaid|sales|marketing|recruiter|hr|finance|account\s+executive|customer\s+success|security\s+clearance)\b/i;

const INCLUDE_LOCATION_RE =
  /\b(israel|tel[\s-]?aviv|ramat[\s-]?gan|herzliya|petah[\s-]?tikva|ra'?anana|kfar[\s-]?saba|netanya|hod[\s-]?hasharon|givatayim|holon|rishon|rehovot|modiin|center|central|sharon|remote)\b/i;

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function normalizeKey(company, position) {
  return `${String(company || "").trim().toLowerCase()}::${String(position || "").trim().toLowerCase()}`;
}

const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);

async function fetchJson(url, options = {}) {
  const {
    retries = 0,
    retryDelayMs = 2_500,
    timeoutMs = 20_000,
    ...fetchOptions
  } = options;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...fetchOptions,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} for ${url}`);
        if (attempt < retries && RETRYABLE_HTTP_STATUSES.has(res.status)) {
          lastError = err;
          const delay = retryDelayMs * 2 ** attempt;
          console.warn(
            `[JobTrack Agent] ${err.message} — retrying in ${Math.round(delay / 1000)}s (${attempt + 1}/${retries})...`,
          );
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw err;
      }
      return res.json();
    } catch (err) {
      lastError = err;
      if (attempt < retries && !String(err?.message || "").startsWith("HTTP 4")) {
        const delay = retryDelayMs * 2 ** attempt;
        console.warn(
          `[JobTrack Agent] Request failed for ${url} (${err instanceof Error ? err.message : String(err)}) — retrying in ${Math.round(delay / 1000)}s (${attempt + 1}/${retries})...`,
        );
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

// JobTrack API endpoints hit Neon serverless Postgres, which can cold-start on
// scheduled runs; allow generous timeout + exponential backoff retries.
function fetchJobTrackJson(url, options = {}) {
  return fetchJson(url, {
    retries: 3,
    retryDelayMs: 2_500,
    timeoutMs: 45_000,
    ...options,
  });
}

async function fetchExistingApplications() {
  if (!API_KEY) {
    console.warn("JOBTRACK_API_KEY not set — skipping existing-app deduplication.");
    return { urls: new Set(), keys: new Set() };
  }
  const data = await fetchJobTrackJson(`${BASE_URL}/api/v1/applications?limit=500`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  const urls = new Set();
  const keys = new Set();
  for (const app of data.applications || []) {
    if (app.url) urls.add(app.url.trim().toLowerCase());
    keys.add(normalizeKey(app.company, app.position));
  }
  return { urls, keys };
}

const DEFAULT_RESUME_PREFERENCES = {
  preferredTrack: "auto",
  aiSummaryTailoring: true,
  customHeadline: null,
  highlightedSkills: [],
  tailoringNote: null,
  targetRoles: [],
  excludeRoles: [],
  targetLocations: [],
};

function cleanStringList(raw, maxItems = 20) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeResumePreferences(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_RESUME_PREFERENCES,
      highlightedSkills: [],
      targetRoles: [],
      excludeRoles: [],
      targetLocations: [],
    };
  }
  const validTracks = ["auto", "devops", "fullstack", "backend", "frontend"];
  const preferredTrack = validTracks.includes(raw.preferredTrack)
    ? raw.preferredTrack
    : "auto";
  const aiSummaryTailoring =
    typeof raw.aiSummaryTailoring === "boolean" ? raw.aiSummaryTailoring : true;
  const customHeadline =
    typeof raw.customHeadline === "string" && raw.customHeadline.trim()
      ? raw.customHeadline.trim().slice(0, 120)
      : null;
  const highlightedSkills = cleanStringList(raw.highlightedSkills, 15);
  const tailoringNote =
    typeof raw.tailoringNote === "string" && raw.tailoringNote.trim()
      ? raw.tailoringNote.trim().slice(0, 400)
      : null;
  const targetRoles = cleanStringList(raw.targetRoles, 20);
  const excludeRoles = cleanStringList(raw.excludeRoles, 20);
  const targetLocations = cleanStringList(raw.targetLocations, 20);

  return {
    preferredTrack,
    aiSummaryTailoring,
    customHeadline,
    highlightedSkills,
    tailoringNote,
    targetRoles,
    excludeRoles,
    targetLocations,
  };
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildKeywordRegex(keywords) {
  const escaped = keywords
    .map((k) => escapeRegExp(k.trim()))
    .filter(Boolean);
  if (escaped.length === 0) return null;
  return new RegExp(`(${escaped.join("|")})`, "i");
}

function filterJobsForUser(rawJobs, resumePreferences) {
  const includeRoleRe =
    buildKeywordRegex(resumePreferences.targetRoles) || INCLUDE_ROLE_RE;
  const excludeRoleRe =
    buildKeywordRegex(resumePreferences.excludeRoles) || EXCLUDE_ROLE_RE;
  const customLocRe = buildKeywordRegex(resumePreferences.targetLocations);

  return rawJobs.filter((job) => {
    const title = job.position || "";
    const location = job.location || "";
    if (!includeRoleRe.test(title)) return false;
    if (excludeRoleRe.test(title)) return false;
    if (customLocRe) {
      return customLocRe.test(location);
    }
    return isEligibleLocation(location);
  });
}

async function resolveAgentConfig() {
  let minFitScore = 70;
  let minScoreSource = "default";
  let resumePreferences = { ...DEFAULT_RESUME_PREFERENCES, highlightedSkills: [] };

  if (API_KEY) {
    try {
      const config = await fetchJobTrackJson(`${BASE_URL}/api/v1/agent-config`, {
        headers: { Authorization: `Bearer ${API_KEY}` },
      });
      const parsed = Number(config?.minFitScore);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
        minFitScore = Math.round(parsed);
        minScoreSource = "JobTrack account settings";
      }
      if (config?.resumePreferences) {
        resumePreferences = normalizeResumePreferences(config.resumePreferences);
      }
    } catch (err) {
      console.warn(
        `Could not fetch /api/v1/agent-config (${err.message}) — falling back to defaults.`,
      );
    }
  }

  if (RAW_MIN_FIT_SCORE_OVERRIDE !== "") {
    const parsed = Number(RAW_MIN_FIT_SCORE_OVERRIDE);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
      minFitScore = Math.round(parsed);
      minScoreSource = "env/input override";
    }
  }

  return { minFitScore, minScoreSource, resumePreferences };
}

function loadScoredCache() {
  if (!fs.existsSync(SCORED_CACHE_PATH)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(SCORED_CACHE_PATH, "utf8"));
    if (!raw || typeof raw !== "object") return {};
    const cutoffMs = Date.now() - CACHE_TTL_DAYS * 24 * 60 * 60 * 1000;
    const pruned = {};
    for (const [url, entry] of Object.entries(raw)) {
      if (
        entry &&
        typeof entry.score === "number" &&
        typeof entry.seenAt === "string"
      ) {
        const ts = Date.parse(entry.seenAt);
        if (!Number.isNaN(ts) && ts >= cutoffMs) {
          pruned[url] = { score: entry.score, seenAt: entry.seenAt };
        }
      }
    }
    return pruned;
  } catch (err) {
    console.warn("Could not read scored-jobs cache:", err.message);
    return {};
  }
}

function saveScoredCache(cache) {
  try {
    fs.mkdirSync(path.dirname(SCORED_CACHE_PATH), { recursive: true });
    fs.writeFileSync(
      SCORED_CACHE_PATH,
      JSON.stringify(cache, null, 2),
      "utf8",
    );
  } catch (err) {
    console.warn("Could not save scored-jobs cache:", err.message);
  }
}

async function discoverFromGreenhouse() {
  const results = [];
  await Promise.all(
    GREENHOUSE_BOARDS.map(async ({ slug, company }) => {
      try {
        const data = await fetchJson(
          `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
        );
        for (const job of data.jobs || []) {
          const title = job.title || "";
          const location = job.location?.name || "";
          if (!title || !job.absolute_url) continue;

          const plainDesc = String(job.content || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          results.push({
            company,
            position: title.trim(),
            location: location.trim() || "Central Israel",
            url: job.absolute_url,
            jobSource: "Greenhouse",
            description: plainDesc,
          });
        }
      } catch {
        // Silently skip boards that are unavailable or moved
      }
    }),
  );
  return results;
}

function isEligibleLocation(location) {
  if (!INCLUDE_LOCATION_RE.test(location)) return false;
  if (
    /\bremote\b/i.test(location) &&
    /\b(us|usa|united states|canada|americas|latam|apac|uk only)\b/i.test(
      location,
    ) &&
    !/\b(israel|emea|global|worldwide|anywhere)\b/i.test(location)
  ) {
    return false;
  }
  return true;
}

async function discoverFromLever() {
  const results = [];
  await Promise.all(
    LEVER_BOARDS.map(async ({ slug, company }) => {
      try {
        const jobs = await fetchJson(
          `https://api.lever.co/v0/postings/${slug}?mode=json`,
        );
        for (const job of Array.isArray(jobs) ? jobs : []) {
          const title = job.text || "";
          const location =
            job.categories?.location || job.workplaceType || "";
          const url = job.hostedUrl || job.applyUrl;
          if (!title || !url) continue;

          const plainDesc = String(job.descriptionPlain || job.description || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          results.push({
            company,
            position: title.trim(),
            location: location.trim() || "Central Israel",
            url,
            jobSource: "Lever",
            description: plainDesc,
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
    }),
  );
  return results;
}

async function discoverFromAshby() {
  const results = [];
  await Promise.all(
    ASHBY_BOARDS.map(async ({ slug, company }) => {
      try {
        const data = await fetchJson(
          `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
        );
        for (const job of data.jobs || []) {
          const title = job.title || "";
          const location =
            job.location ||
            (job.isRemote ? "Remote (Global)" : "");
          const url = job.jobUrl || job.applyUrl;
          if (!title || !url) continue;

          const plainDesc = String(
            job.descriptionPlain || job.descriptionHtml || "",
          )
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          results.push({
            company,
            position: title.trim(),
            location: location.trim() || "Remote",
            url,
            jobSource: "Ashby",
            description: plainDesc,
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
    }),
  );
  return results;
}

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Best-effort discovery from LinkedIn's public guest job search cards (past 7 days).
 * Gracefully returns [] if LinkedIn rate-limits (429/999) or blocks runner IPs.
 */
async function discoverFromLinkedIn() {
  const results = [];
  for (const { keywords, location } of LINKEDIN_QUERIES) {
    try {
      const params = new URLSearchParams({
        keywords,
        location,
        f_TPR: "r604800", // Past 7 days
        start: "0",
      });
      const res = await fetch(
        `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml",
          },
          signal: AbortSignal.timeout(15_000),
        },
      );
      if (!res.ok) continue;

      const html = await res.text();
      const cardBlocks = html.split(/<li[^>]*>/i).slice(1);

      for (const block of cardBlocks) {
        const titleMatch = block.match(
          /base-search-card__title[^>]*>([\s\S]*?)<\/h3>/i,
        );
        const companyMatch = block.match(
          /base-search-card__subtitle[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i,
        );
        const locMatch = block.match(
          /job-search-card__location[^>]*>([\s\S]*?)<\/span>/i,
        );
        const linkMatch = block.match(
          /href="(https:\/\/[a-z.]*linkedin\.com\/jobs\/view\/[^"?]+)/i,
        );

        const title = decodeHtmlEntities(titleMatch?.[1] || "");
        const company = decodeHtmlEntities(companyMatch?.[1] || "");
        const loc = decodeHtmlEntities(locMatch?.[1] || location);
        const url = linkMatch?.[1] || "";

        if (!title || !company || !url) continue;

        results.push({
          company,
          position: title,
          location: loc,
          url,
          jobSource: "LinkedIn",
          description: `${title} at ${company} in ${loc} (discovered via LinkedIn public job search for "${keywords}").`,
        });
      }
    } catch {
      // Non-fatal: LinkedIn may rate-limit cloud runner IPs
    }
  }
  return results;
}

async function discoverFromRemotive() {
  const results = [];
  for (const category of ["software-dev", "devops"]) {
    try {
      const data = await fetchJson(
        `https://remotive.com/api/remote-jobs?category=${category}&limit=30`,
      );
      for (const job of data.jobs || []) {
        const title = job.title || "";
        const location = job.candidate_required_location || "Remote";
        if (!title || !job.url) continue;
        results.push({
          company: job.company_name || "Unknown",
          position: title.trim(),
          location: `Remote (${location.trim()})`,
          url: job.url,
          jobSource: "Remotive",
          description: String(job.description || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2000),
        });
      }
    } catch {
      // Non-fatal
    }
  }
  return results;
}

async function callGemini(body, apiKey = GEMINI_API_KEY) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
  const maxRetries = 3;
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) {
        const errText = await res.text();
        const err = new Error(
          `Gemini API error (${res.status}): ${errText.slice(0, 300)}`,
        );
        if (attempt < maxRetries && RETRYABLE_HTTP_STATUSES.has(res.status)) {
          lastError = err;
          const delay = 3_000 * 2 ** attempt;
          console.warn(
            `[JobTrack Agent] Gemini returned HTTP ${res.status} — retrying in ${Math.round(delay / 1000)}s (${attempt + 1}/${maxRetries})...`,
          );
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw err;
      }
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      return parts.map((p) => p.text || "").join("\n").trim();
    } catch (err) {
      lastError = err;
      if (
        attempt < maxRetries &&
        !String(err?.message || "").startsWith("Gemini API error (4")
      ) {
        const delay = 3_000 * 2 ** attempt;
        console.warn(
          `[JobTrack Agent] Gemini request failed (${err instanceof Error ? err.message : String(err)}) — retrying in ${Math.round(delay / 1000)}s (${attempt + 1}/${maxRetries})...`,
        );
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function discoverFromGeminiSearch() {
  if (!ENABLE_GEMINI_SEARCH || !GEMINI_API_KEY) return [];
  try {
    const prompt = `Search for currently open Junior or Entry-Level (0-2 years experience) DevOps Engineer, Infrastructure Automation Engineer, or Full-Stack Software Engineer (TypeScript/React/Next.js/Node.js/Python) job openings in Central Israel (Tel-Aviv, Ramat Gan, Herzliya, Petah Tikva, Ra'anana) or Remote Israel.

Return ONLY a raw JSON array (no markdown fences) of up to 8 real, verified job postings with exact keys:
[
  {
    "company": "string",
    "position": "string",
    "location": "string",
    "url": "https://...",
    "jobSource": "Web Search",
    "description": "2-4 sentence summary of stack & requirements from the posting"
  }
]
Only include postings with real, direct http(s) career/job URLs you actually found via search. Do NOT invent URLs.`;

    const raw = await callGemini({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
    });

    const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (j) =>
        j &&
        typeof j.company === "string" &&
        typeof j.position === "string" &&
        typeof j.url === "string" &&
        /^https?:\/\//i.test(j.url) &&
        !EXCLUDE_ROLE_RE.test(j.position),
    );
  } catch (err) {
    console.warn("Gemini Google Search discovery failed:", err.message);
    return [];
  }
}

async function scoreAndTailorCandidates(
  candidates,
  masterResume,
  minFitScore,
  resumePreferences,
  geminiApiKey = GEMINI_API_KEY,
) {
  if (candidates.length === 0) return { matches: [], allScored: [] };
  const forcedTrack =
    resumePreferences.preferredTrack &&
    resumePreferences.preferredTrack !== "auto"
      ? resumePreferences.preferredTrack
      : null;

  if (!geminiApiKey) {
    const fallback = candidates.slice(0, MAX_JOBS).map((c) => ({
      ...c,
      fitScore: 75,
      track:
        forcedTrack ||
        (/\b(devops|infra|sre|platform|automation)\b/i.test(c.position)
          ? "devops"
          : "fullstack"),
      whyFit: "Matched target keywords and location criteria.",
      tailoredSummary: null,
    }));
    return { matches: fallback, allScored: fallback };
  }

  const candidateName = masterResume.contact?.fullName || "the candidate";

  const prefLines = [];
  if (forcedTrack) {
    prefLines.push(
      `- User prefers the "${forcedTrack}" resume track (favor roles aligned with "${forcedTrack}").`,
    );
  }
  if (resumePreferences.highlightedSkills.length > 0) {
    prefLines.push(
      `- Highlighted / emphasized skills to prioritize where relevant: ${resumePreferences.highlightedSkills.join(", ")}.`,
    );
  }
  if (resumePreferences.tailoringNote) {
    prefLines.push(
      `- Custom user tailoring instructions: ${resumePreferences.tailoringNote}`,
    );
  }
  const userPrefsSection =
    prefLines.length > 0
      ? `\nUSER RESUME PREFERENCES:\n${prefLines.join("\n")}\n`
      : "";

  const prompt = `You are a career assistant evaluating job postings for ${candidateName}.

VERIFIED CANDIDATE RESUME (STRICT TRUTH — NEVER FABRICATE SKILLS, TITLES, OR METRICS):
${JSON.stringify(
  {
    skills: masterResume.skills,
    experience: masterResume.experience,
    projects: masterResume.projects,
    education: masterResume.education,
  },
  null,
  2,
)}
${userPrefsSection}
CANDIDATE JOB POSTINGS:
${JSON.stringify(
  candidates.map((c, idx) => ({
    index: idx,
    company: c.company,
    position: c.position,
    location: c.location,
    url: c.url,
    description: (c.description || "").slice(0, 900),
  })),
  null,
  2,
)}

For each posting, evaluate fit strictly based on ${candidateName}'s verified background and seniority level shown in the resume above.
Return a JSON array of objects with:
- "index": number (matching input index)
- "fitScore": integer 0-100 (penalize heavily if seniority or stack clearly mismatches the resume)
- "track": one of "devops", "fullstack", "backend", "frontend"
- "whyFit": concise 1-2 sentence explanation of why this matches (or doesn't)
- "tailoredSummary": a tailored 2-3 sentence resume Summary strictly using ONLY verified facts from the resume above, highlighting the skills that match this specific role.`;

  const raw = await callGemini(
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
      },
    },
    geminiApiKey,
  );

  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) return { matches: [], allScored: [] };

  const allScored = parsed
    .filter(
      (item) =>
        typeof item.index === "number" &&
        candidates[item.index] &&
        Number.isFinite(Number(item.fitScore)),
    )
    .map((item) => ({
      ...candidates[item.index],
      fitScore: Number(item.fitScore),
      track:
        forcedTrack ||
        (["devops", "fullstack", "backend", "frontend"].includes(item.track)
          ? item.track
          : "fullstack"),
      whyFit: String(item.whyFit || ""),
      tailoredSummary:
        resumePreferences.aiSummaryTailoring &&
        typeof item.tailoredSummary === "string" &&
        item.tailoredSummary.trim()
          ? item.tailoredSummary.trim()
          : null,
    }));

  const matches = allScored
    .filter((item) => item.fitScore >= minFitScore)
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, MAX_JOBS);

  return { matches, allScored };
}

async function uploadPdfToVercelBlob(pdfPath) {
  if (!BLOB_TOKEN) return null;
  try {
    const { put } = await import("@vercel/blob");
    const fileBuffer = fs.readFileSync(pdfPath);
    const filename = `resumes/${crypto.randomUUID()}-${path.basename(pdfPath)}`;
    const blob = await put(filename, fileBuffer, {
      access: "public",
      contentType: "application/pdf",
      token: BLOB_TOKEN,
    });
    return blob.url;
  } catch (err) {
    console.warn("Vercel Blob upload skipped/failed:", err.message);
    return null;
  }
}

function generateTailoredPdf(
  job,
  resumePreferences,
  masterPathOverride = null,
  filePrefix = "",
) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safePrefix = filePrefix ? `${slugify(filePrefix)}_` : "";
  const fileName = `${dateStamp}_${safePrefix}${slugify(job.company)}_${slugify(job.position)}.pdf`;
  const outPath = path.resolve(process.cwd(), "agent/resumes", fileName);

  const cmdArgs = [
    path.resolve(process.cwd(), "agent/render-resume.mjs"),
    "--track",
    job.track,
    "--out",
    outPath,
  ];
  if (masterPathOverride) {
    cmdArgs.push("--master", masterPathOverride);
  }

  const overridePayload = {};
  if (resumePreferences.aiSummaryTailoring && job.tailoredSummary) {
    overridePayload.summary = job.tailoredSummary;
  }
  if (resumePreferences.customHeadline) {
    overridePayload.headline = resumePreferences.customHeadline;
  }
  if (resumePreferences.highlightedSkills.length > 0) {
    overridePayload.highlightedSkills = resumePreferences.highlightedSkills;
  }

  let tmpOverride = null;
  if (Object.keys(overridePayload).length > 0) {
    tmpOverride = path.join(
      os.tmpdir(),
      `jobtrack-override-${crypto.randomUUID()}.json`,
    );
    fs.writeFileSync(
      tmpOverride,
      JSON.stringify(overridePayload, null, 2),
      "utf8",
    );
    cmdArgs.push("--override", tmpOverride);
  }

  try {
    execFileSync(process.execPath, cmdArgs, { stdio: "pipe" });
  } finally {
    if (tmpOverride && fs.existsSync(tmpOverride)) {
      fs.unlinkSync(tmpOverride);
    }
  }

  return { outPath, fileName };
}

async function logApplicationToJobTrack(job, resumeUrl, resumeFileName) {
  const notesLines = [
    `[Agent Match Score: ${job.fitScore}/100 | Track: ${job.track.toUpperCase()}]`,
    job.whyFit,
    `Tailored Resume: ${resumeFileName}`,
  ].filter(Boolean);

  return fetchJobTrackJson(`${BASE_URL}/api/v1/applications`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      company: job.company,
      position: job.position,
      location: job.location,
      status: "To Apply",
      url: job.url,
      resumeUrl: resumeUrl || null,
      jobSource: job.jobSource || "AI Agent",
      notes: notesLines.join("\n"),
      skipIfDuplicate: true,
      notify: false,
    }),
  });
}

async function sendJobAlertNotifications(createdJobs) {
  if (!API_KEY || createdJobs.length === 0) return;
  for (const job of createdJobs) {
    const details = [
      `📍 ${job.location}`,
      `🎯 Match: ${job.fitScore}/100 (${String(job.track || "fullstack").toUpperCase()})`,
    ];
    if (job.whyFit) {
      details.push("", job.whyFit);
    }

    await fetchJobTrackJson(`${BASE_URL}/api/v1/notify`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: `${job.company} — ${job.position}`,
        message: details.join("\n"),
        applicationId: job.applicationId || null,
        jobUrl: job.url || null,
        resumeUrl: job.resumeUrl || null,
      }),
    });
  }
}

async function sendEmptyRunNotification({ totalRaw, freshCount, minFitScore }) {
  if (!API_KEY) return;
  await fetchJobTrackJson(`${BASE_URL}/api/v1/notify`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: "JobTrack Check Complete — 0 new matches",
      message: `Checked ${totalRaw} openings (${freshCount} new after deduplication) with minimum score ${minFitScore}/100.\nNo new high-fit roles matched this run.`,
    }),
  });
}

async function sendRunnerEmptyRunNotification(
  userId,
  { totalRaw, freshCount, minFitScore },
) {
  if (!RUNNER_SECRET || !userId) return;
  await fetchJobTrackJson(`${BASE_URL}/api/v1/runner/notify-empty`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RUNNER_SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      totalRaw,
      freshCount,
      minFitScore,
    }),
  });
}

async function sendRunnerErrorNotification(userId, errorMessage) {
  if (!RUNNER_SECRET || !userId) return;
  try {
    await fetchJobTrackJson(`${BASE_URL}/api/v1/runner/notify-error`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RUNNER_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId,
        errorMessage: String(errorMessage || "Unknown error").slice(0, 2000),
      }),
    });
  } catch (notifyErr) {
    console.warn(
      `[JobTrack Agent] Could not send error notification for ${userId}:`,
      notifyErr instanceof Error ? notifyErr.message : String(notifyErr),
    );
  }
}

async function dispatchRunnerJob(userId, job, resumeUrl, resumeFileName) {
  const notesLines = [
    `[Agent Match Score: ${job.fitScore}/100 | Track: ${job.track.toUpperCase()}]`,
    job.whyFit,
    `Tailored Resume: ${resumeFileName}`,
  ].filter(Boolean);

  return fetchJobTrackJson(`${BASE_URL}/api/v1/runner/dispatch-job`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RUNNER_SECRET}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      company: job.company,
      position: job.position,
      location: job.location,
      url: job.url,
      resumeUrl: resumeUrl || null,
      jobSource: job.jobSource || "AI Agent",
      notes: notesLines.join("\n"),
      fitScore: job.fitScore,
      track: job.track,
      whyFit: job.whyFit || "",
      notify: true,
    }),
  });
}

async function scrapeAllRawBoards() {
  const [ghJobs, leverJobs, ashbyJobs, remotiveJobs, linkedInJobs, searchJobs] =
    await Promise.all([
      discoverFromGreenhouse(),
      discoverFromLever(),
      discoverFromAshby(),
      discoverFromRemotive(),
      discoverFromLinkedIn(),
      discoverFromGeminiSearch(),
    ]);

  console.log(
    `[JobTrack Agent] Raw scraped boards — Greenhouse: ${ghJobs.length}, Lever: ${leverJobs.length}, Ashby: ${ashbyJobs.length}, Remotive: ${remotiveJobs.length}, LinkedIn: ${linkedInJobs.length}, Gemini Search: ${searchJobs.length}`,
  );

  return [
    ...searchJobs,
    ...linkedInJobs,
    ...ghJobs,
    ...leverJobs,
    ...ashbyJobs,
    ...remotiveJobs,
  ];
}

async function processUserDiscovery({
  userId,
  userLabel,
  masterResume,
  geminiApiKey,
  minFitScore,
  resumePreferences,
  existingUrls,
  existingKeys,
  allRawJobs,
  scoredCache,
  mode,
}) {
  const cachePrefix = userId ? `${userId}::` : "";
  const filteredJobs = filterJobsForUser(allRawJobs, resumePreferences);

  const seenUrls = new Set(existingUrls);
  const seenKeys = new Set(existingKeys);
  const freshCandidates = [];
  let skippedFromCache = 0;

  for (const job of filteredJobs) {
    const normUrl = String(job.url || "").trim().toLowerCase();
    const normKey = normalizeKey(job.company, job.position);
    if (!normUrl || seenUrls.has(normUrl) || seenKeys.has(normKey)) continue;

    const cacheKey = `${cachePrefix}${normUrl}`;
    const cached = scoredCache[cacheKey] || (!userId ? scoredCache[normUrl] : null);
    if (cached && cached.score < minFitScore) {
      skippedFromCache += 1;
      seenUrls.add(normUrl);
      seenKeys.add(normKey);
      continue;
    }

    seenUrls.add(normUrl);
    seenKeys.add(normKey);
    freshCandidates.push(job);
  }

  console.log(
    `[${userLabel}] Eligible: ${filteredJobs.length}, Fresh: ${freshCandidates.length} (skipped ${skippedFromCache} cached, minScore=${minFitScore}, track=${resumePreferences.preferredTrack})`,
  );

  if (freshCandidates.length === 0) {
    if (!DRY_RUN && NOTIFY_ON_EMPTY) {
      if (mode === "single") {
        await sendEmptyRunNotification({
          totalRaw: filteredJobs.length,
          freshCount: 0,
          minFitScore,
        });
      } else {
        await sendRunnerEmptyRunNotification(userId, {
          totalRaw: filteredJobs.length,
          freshCount: 0,
          minFitScore,
        });
      }
    }
    return;
  }

  const { matches: rankedMatches, allScored } = await scoreAndTailorCandidates(
    freshCandidates.slice(0, 25),
    masterResume,
    minFitScore,
    resumePreferences,
    geminiApiKey,
  );

  const nowIso = new Date().toISOString();
  let newlyCachedCount = 0;
  for (const item of allScored) {
    const normUrl = String(item.url || "").trim().toLowerCase();
    if (!normUrl) continue;
    const cacheKey = `${cachePrefix}${normUrl}`;
    if (item.fitScore < minFitScore) {
      scoredCache[cacheKey] = { score: item.fitScore, seenAt: nowIso };
      newlyCachedCount += 1;
    } else if (scoredCache[cacheKey]) {
      delete scoredCache[cacheKey];
    }
  }

  console.log(
    `[${userLabel}] Selected ${rankedMatches.length} high-fit match(es) (>= ${minFitScore}); cached ${newlyCachedCount} below-threshold job(s).`,
  );

  let tmpMasterPath = null;
  if (mode === "runner") {
    tmpMasterPath = path.join(
      os.tmpdir(),
      `jobtrack-master-${crypto.randomUUID()}.json`,
    );
    fs.writeFileSync(tmpMasterPath, JSON.stringify(masterResume, null, 2), "utf8");
  }

  const createdJobs = [];
  try {
    for (const job of rankedMatches) {
      const { outPath, fileName } = generateTailoredPdf(
        job,
        resumePreferences,
        tmpMasterPath,
        mode === "runner" ? userId.slice(0, 8) : "",
      );
      console.log(
        `  • [${job.fitScore}] ${job.company} — ${job.position} (${job.track}) → ${fileName}`,
      );

      if (DRY_RUN) {
        createdJobs.push(job);
        continue;
      }

      const pdfExists = fs.existsSync(outPath);
      const resumeUrl = pdfExists ? await uploadPdfToVercelBlob(outPath) : null;

      if (mode === "runner") {
        const res = await dispatchRunnerJob(userId, job, resumeUrl, fileName);
        if (res.created) createdJobs.push(job);
      } else {
        if (!API_KEY) {
          throw new Error("JOBTRACK_API_KEY is required for non-dry-run mode.");
        }
        const res = await logApplicationToJobTrack(job, resumeUrl, fileName);
        if (res.created) {
          createdJobs.push({
            ...job,
            applicationId: res.application?.id || null,
            resumeUrl: resumeUrl || null,
          });
        }
      }
    }
  } finally {
    if (tmpMasterPath && fs.existsSync(tmpMasterPath)) {
      fs.unlinkSync(tmpMasterPath);
    }
  }

  if (mode === "single") {
    if (!DRY_RUN && createdJobs.length > 0) {
      await sendJobAlertNotifications(createdJobs);
      console.log(
        `[${userLabel}] Logged ${createdJobs.length} applications and sent ${createdJobs.length} interactive Telegram alert(s).`,
      );
    } else if (!DRY_RUN && createdJobs.length === 0 && NOTIFY_ON_EMPTY) {
      await sendEmptyRunNotification({
        totalRaw: filteredJobs.length,
        freshCount: freshCandidates.length,
        minFitScore,
      });
    }
  } else {
    console.log(
      `[${userLabel}] Dispatched ${createdJobs.length} new job(s) & Telegram alert(s).`,
    );
    if (!DRY_RUN && createdJobs.length === 0 && NOTIFY_ON_EMPTY) {
      await sendRunnerEmptyRunNotification(userId, {
        totalRaw: filteredJobs.length,
        freshCount: freshCandidates.length,
        minFitScore,
      });
    }
  }
}

async function main() {
  const scoredCache = loadScoredCache();
  console.log(
    `[JobTrack Agent] Loaded ${Object.keys(scoredCache).length} cached scored job(s) (${CACHE_TTL_DAYS}-day TTL).`,
  );

  // Multi-user SaaS Runner Mode
  if (RUNNER_SECRET) {
    console.log(
      `[JobTrack Agent] Running in MULTI-USER runner mode (dryRun=${DRY_RUN}, maxJobs=${MAX_JOBS}).`,
    );
    const data = await fetchJobTrackJson(`${BASE_URL}/api/v1/runner/users`, {
      headers: { Authorization: `Bearer ${RUNNER_SECRET}` },
    });
    let users = Array.isArray(data.users) ? data.users : [];
    if (TARGET_USER_ID) {
      users = users.filter((u) => u.id === TARGET_USER_ID);
      console.log(
        `[JobTrack Agent] Scoped to single user ${TARGET_USER_ID} (matched ${users.length}).`,
      );
    } else {
      console.log(
        `[JobTrack Agent] Found ${users.length} active user(s) with master resume & Gemini API key.`,
      );
    }
    if (users.length === 0) return;

    const allRawJobs = await scrapeAllRawBoards();

    let failedCount = 0;
    for (const user of users) {
      const overrideScore =
        RAW_MIN_FIT_SCORE_OVERRIDE !== "" &&
        Number.isFinite(Number(RAW_MIN_FIT_SCORE_OVERRIDE))
          ? Math.round(Number(RAW_MIN_FIT_SCORE_OVERRIDE))
          : user.minFitScore;
      try {
        await processUserDiscovery({
          userId: user.id,
          userLabel: user.name || user.id,
          masterResume: user.masterResume,
          geminiApiKey: user.geminiApiKey,
          minFitScore: overrideScore,
          resumePreferences: normalizeResumePreferences(user.resumePreferences),
          existingUrls: user.existingUrls || [],
          existingKeys: user.existingKeys || [],
          allRawJobs,
          scoredCache,
          mode: "runner",
        });
      } catch (err) {
        failedCount += 1;
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(
          `[JobTrack Agent] Failed for user ${user.name || user.id}:`,
          errMsg,
        );
        if (!DRY_RUN) {
          await sendRunnerErrorNotification(user.id, errMsg);
        }
      }
    }

    if (!DRY_RUN) {
      saveScoredCache(scoredCache);
    }
    if (TARGET_USER_ID && failedCount > 0) {
      process.exitCode = 1;
    }
    return;
  }

  // Single-user fallback mode (local CLI or legacy JOBTRACK_API_KEY)
  const masterPath = path.resolve(process.cwd(), "agent/master-resume.json");
  if (!fs.existsSync(masterPath)) {
    throw new Error(
      "Missing agent/master-resume.json. Provide it locally, via MASTER_RESUME_JSON_B64 secret, or enable multi-user mode via JOBTRACK_RUNNER_SECRET.",
    );
  }
  const masterResume = JSON.parse(fs.readFileSync(masterPath, "utf8"));

  const { minFitScore, minScoreSource, resumePreferences } =
    await resolveAgentConfig();

  console.log(
    `[JobTrack Agent] Running in SINGLE-USER mode (dryRun=${DRY_RUN}, maxJobs=${MAX_JOBS}, minScore=${minFitScore} [${minScoreSource}], track=${resumePreferences.preferredTrack}, aiSummary=${resumePreferences.aiSummaryTailoring}, notifyOnEmpty=${NOTIFY_ON_EMPTY})`,
  );

  const existing = await fetchExistingApplications();
  const allRawJobs = await scrapeAllRawBoards();

  await processUserDiscovery({
    userId: "",
    userLabel: masterResume.contact?.fullName || "JobTrack Agent",
    masterResume,
    geminiApiKey: GEMINI_API_KEY,
    minFitScore,
    resumePreferences,
    existingUrls: existing.urls,
    existingKeys: existing.keys,
    allRawJobs,
    scoredCache,
    mode: "single",
  });

  if (!DRY_RUN) {
    saveScoredCache(scoredCache);
  }
}

main().catch((err) => {
  console.error("[JobTrack Agent] Fatal error:", err);
  process.exit(1);
});
