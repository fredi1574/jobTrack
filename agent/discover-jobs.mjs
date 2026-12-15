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

const MAX_SCORE_CANDIDATES = 75;
const SCORE_BATCH_SIZE = 25;

// Public Greenhouse boards for Israeli & Israel-R&D tech companies
const GREENHOUSE_BOARDS = [
  { slug: "monday", company: "Monday.com", isIsraeli: true },
  { slug: "wix", company: "Wix", isIsraeli: true },
  { slug: "appsflyer", company: "AppsFlyer", isIsraeli: true },
  { slug: "gongio", company: "Gong", isIsraeli: true },
  { slug: "snyk", company: "Snyk", isIsraeli: true },
  { slug: "melio", company: "Melio", isIsraeli: true },
  { slug: "fiverr", company: "Fiverr", isIsraeli: true },
  { slug: "riskified", company: "Riskified", isIsraeli: true },
  { slug: "payoneer", company: "Payoneer", isIsraeli: true },
  { slug: "sentinelone", company: "SentinelOne", isIsraeli: true },
  { slug: "torq", company: "Torq", isIsraeli: true },
  { slug: "cyera", company: "Cyera", isIsraeli: true },
  { slug: "redis", company: "Redis", isIsraeli: true },
  { slug: "jfrog", company: "JFrog", isIsraeli: true },
  { slug: "fireblocks", company: "Fireblocks", isIsraeli: true },
  { slug: "hibob", company: "HiBob", isIsraeli: true },
  { slug: "honeybook", company: "HoneyBook", isIsraeli: true },
  { slug: "lusha", company: "Lusha", isIsraeli: true },
  { slug: "starkware", company: "StarkWare", isIsraeli: true },
  { slug: "elementor", company: "Elementor", isIsraeli: true },
  { slug: "taboola", company: "Taboola", isIsraeli: true },
  { slug: "pagaya", company: "Pagaya", isIsraeli: true },
  { slug: "similarweb", company: "Similarweb", isIsraeli: true },
  { slug: "tipalti", company: "Tipalti", isIsraeli: true },
  { slug: "papayaglobal", company: "Papaya Global", isIsraeli: true },
  { slug: "rapyd", company: "Rapyd", isIsraeli: true },
  { slug: "catonetworks", company: "Cato Networks", isIsraeli: true },
  { slug: "claroty", company: "Claroty", isIsraeli: true },
  { slug: "axonius", company: "Axonius", isIsraeli: true },
  { slug: "pentera", company: "Pentera", isIsraeli: true },
  { slug: "coralogix", company: "Coralogix", isIsraeli: true },
  { slug: "logzio", company: "Logz.io", isIsraeli: true },
  { slug: "bigpanda", company: "BigPanda", isIsraeli: true },
  { slug: "walkme", company: "WalkMe", isIsraeli: true },
  { slug: "sisense", company: "Sisense", isIsraeli: true },
  { slug: "yotpo", company: "Yotpo", isIsraeli: true },
  { slug: "lemonade", company: "Lemonade", isIsraeli: true },
  { slug: "nextinsurance", company: "Next Insurance", isIsraeli: true },
  { slug: "guesty", company: "Guesty", isIsraeli: true },
  { slug: "bizzabo", company: "Bizzabo", isIsraeli: true },
  { slug: "lightricks", company: "Lightricks", isIsraeli: true },
  { slug: "artlist", company: "Artlist", isIsraeli: true },
  { slug: "riverside", company: "Riverside", isIsraeli: true },
  { slug: "aidoc", company: "Aidoc", isIsraeli: true },
  { slug: "bringg", company: "Bringg", isIsraeli: true },
  { slug: "optibus", company: "Optibus", isIsraeli: true },
  { slug: "verbit", company: "Verbit", isIsraeli: true },
  { slug: "vastdata", company: "VAST Data", isIsraeli: true },
  { slug: "hailo", company: "Hailo", isIsraeli: true },
  { slug: "outbrain", company: "Outbrain", isIsraeli: true },
  { slug: "naturalintelligence", company: "Natural Intelligence", isIsraeli: true },
  { slug: "sunbit", company: "Sunbit", isIsraeli: true },
  { slug: "saltsecurity", company: "Salt Security", isIsraeli: true },
  { slug: "hunters", company: "Hunters", isIsraeli: true },
  { slug: "drivenets", company: "DriveNets", isIsraeli: true },
  { slug: "navan", company: "Navan", isIsraeli: true },
  { slug: "ownbackup", company: "Own Company", isIsraeli: true },
  { slug: "playtika", company: "Playtika", isIsraeli: true },
  { slug: "kaltura", company: "Kaltura", isIsraeli: true },
  { slug: "via", company: "Via", isIsraeli: true },
  { slug: "vercel", company: "Vercel", isIsraeli: false },
  { slug: "cloudflare", company: "Cloudflare", isIsraeli: false },
  { slug: "datadog", company: "Datadog", isIsraeli: false },
  { slug: "stripe", company: "Stripe", isIsraeli: false },
];

// Public Lever boards (free JSON API)
const LEVER_BOARDS = [
  { slug: "forter", company: "Forter", isIsraeli: true },
  { slug: "armis", company: "Armis", isIsraeli: true },
  { slug: "orca-security", company: "Orca Security", isIsraeli: true },
  { slug: "brightdata", company: "Bright Data", isIsraeli: true },
  { slug: "bigid", company: "BigID", isIsraeli: true },
  { slug: "island", company: "Island", isIsraeli: true },
  { slug: "drata", company: "Drata", isIsraeli: false },
  { slug: "tailscale", company: "Tailscale", isIsraeli: false },
  { slug: "cybereason", company: "Cybereason", isIsraeli: true },
  { slug: "perimeter81", company: "Perimeter 81", isIsraeli: true },
  { slug: "checkmarx", company: "Checkmarx", isIsraeli: true },
  { slug: "bluevine", company: "Bluevine", isIsraeli: true },
  { slug: "fundbox", company: "Fundbox", isIsraeli: true },
  { slug: "transmitsecurity", company: "Transmit Security", isIsraeli: true },
  { slug: "veriti", company: "Veriti", isIsraeli: true },
];

// Public Ashby boards (free JSON API)
const ASHBY_BOARDS = [
  { slug: "deel", company: "Deel", isIsraeli: true },
  { slug: "wiz", company: "Wiz", isIsraeli: true },
  { slug: "upwind", company: "Upwind", isIsraeli: true },
  { slug: "cycode", company: "Cycode", isIsraeli: true },
  { slug: "jit", company: "Jit", isIsraeli: true },
  { slug: "descarteslabs", company: "Descartes Labs", isIsraeli: false },
  { slug: "supabase", company: "Supabase", isIsraeli: false },
  { slug: "posthog", company: "PostHog", isIsraeli: false },
  { slug: "linear", company: "Linear", isIsraeli: false },
  { slug: "elevenlabs", company: "ElevenLabs", isIsraeli: false },
  { slug: "replit", company: "Replit", isIsraeli: false },
];

// Public SmartRecruiters boards (free JSON API)
const SMARTRECRUITERS_BOARDS = [
  { slug: "Wix2", company: "Wix", isIsraeli: true },
  { slug: "PaloAltoNetworks2", company: "Palo Alto Networks", isIsraeli: true },
  { slug: "Visa", company: "Visa", isIsraeli: false },
  { slug: "Amdocs", company: "Amdocs", isIsraeli: true },
  { slug: "CheckPointSoftwareTechnologies", company: "Check Point", isIsraeli: true },
];

const INCLUDE_ROLE_RE =
  /\b(devops|dev\s*ops|infrastructure|infra|sre|site\s*reliability|platform|automation|full[\s-]?stack|fullstack|frontend|front[\s-]?end|backend|back[\s-]?end|software\s+engineer|software\s+developer|web\s+developer|react|next\.?js|node\.?js|python)\b/i;

const BASE_NOISE_EXCLUDE_RE =
  /\b(unpaid|sales|marketing|recruiter|hr|finance|account\s+executive|customer\s+success|security\s+clearance)\b/i;

const EXCLUDE_ROLE_RE =
  /\b(senior|sr\.?|staff|principal|lead|manager|director|vp|head\s+of|architect|intern|internship|student|unpaid|sales|marketing|recruiter|hr|finance|account\s+executive|customer\s+success|security\s+clearance)\b/i;

const INCLUDE_LOCATION_RE =
  /\b(israel|tel[\s-]?aviv|ramat[\s-]?gan|herzliya|petah[\s-]?tikva|ra'?anana|kfar[\s-]?saba|netanya|hod[\s-]?hasharon|givatayim|holon|rishon|rehovot|modiin|center|central|sharon|remote)\b/i;

const ISRAEL_LOCATION_RE =
  /\b(israel|tel[\s-]?aviv|ramat[\s-]?gan|herzliya|petah[\s-]?tikva|ra'?anana|kfar[\s-]?saba|netanya|hod[\s-]?hasharon|givatayim|holon|rishon|rehovot|modiin|haifa|jerusalem|beer[\s-]?sheva|yokneam|caesarea|bnei[\s-]?brak|bat[\s-]?yam|center|central|sharon|il\b)/i;

const NON_ISRAEL_REGION_RE =
  /\b(us|usa|u\.s\.|united\s+states|canada|americas|north\s+america|latam|apac|uk\s+only|united\s+kingdom|germany|france|spain|poland|india|australia|brazil|mexico|singapore|japan)\b/i;

const VALID_SENIORITY_LEVELS = ["intern", "junior", "mid", "senior", "lead"];
const VALID_WORK_MODES = ["remote", "hybrid", "onsite"];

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
  seniorityLevels: [],
  workModes: [],
  enableGeminiSearch: false,
  notifyOnEmpty: false,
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
      seniorityLevels: [],
      workModes: [],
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
  const seniorityLevels = Array.isArray(raw.seniorityLevels)
    ? Array.from(
        new Set(
          raw.seniorityLevels.filter((l) => VALID_SENIORITY_LEVELS.includes(l)),
        ),
      )
    : [];
  const workModes = Array.isArray(raw.workModes)
    ? Array.from(
        new Set(raw.workModes.filter((m) => VALID_WORK_MODES.includes(m))),
      )
    : [];
  const enableGeminiSearch =
    typeof raw.enableGeminiSearch === "boolean" ? raw.enableGeminiSearch : false;
  const notifyOnEmpty =
    typeof raw.notifyOnEmpty === "boolean" ? raw.notifyOnEmpty : false;

  return {
    preferredTrack,
    aiSummaryTailoring,
    customHeadline,
    highlightedSkills,
    tailoringNote,
    targetRoles,
    excludeRoles,
    targetLocations,
    seniorityLevels,
    workModes,
    enableGeminiSearch,
    notifyOnEmpty,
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

function buildSeniorityExcludeRegex(seniorityLevels) {
  const levels =
    Array.isArray(seniorityLevels) && seniorityLevels.length > 0
      ? new Set(seniorityLevels)
      : new Set(["junior"]);
  const parts = [];
  if (!levels.has("intern")) {
    parts.push("intern", "internship", "student");
  }
  if (!levels.has("senior") && !levels.has("lead")) {
    parts.push(
      "senior",
      "sr\\.?",
      "staff",
      "principal",
      "lead",
      "manager",
      "director",
      "vp",
      "head\\s+of",
      "architect",
    );
  } else if (!levels.has("lead")) {
    parts.push("staff", "principal", "director", "vp", "head\\s+of", "manager");
  }
  if (parts.length === 0) return null;
  return new RegExp(`\\b(${parts.join("|")})\\b`, "i");
}

function isIsraelFocusedPreferences(resumePreferences) {
  const locs = resumePreferences.targetLocations || [];
  if (locs.length === 0) return true;
  const joined = locs.join(" ");
  const wantsGlobal = /\b(global|worldwide|anywhere|emea|europe|us|usa|americas)\b/i.test(
    joined,
  );
  return ISRAEL_LOCATION_RE.test(joined) && !wantsGlobal;
}

function matchesLocationAndWorkMode(job, resumePreferences, customLocRe) {
  const location = String(job.location || "");
  const title = String(job.position || "");
  const descHead = String(job.description || "").slice(0, 600);
  const combined = `${location} ${title}`;

  const modes =
    Array.isArray(resumePreferences.workModes) &&
    resumePreferences.workModes.length > 0
      ? new Set(resumePreferences.workModes)
      : new Set(["remote", "hybrid", "onsite"]);

  const isRemote = /\bremote\b/i.test(combined);
  const isHybrid = /\bhybrid\b/i.test(`${combined} ${descHead}`);
  const isExplicitOnsite = /\b(on[\s-]?site|in[\s-]?office)\b/i.test(
    `${combined} ${descHead}`,
  );

  // If user wants Remote ONLY, require remote signal
  if (modes.size === 1 && modes.has("remote")) {
    if (!isRemote && !/\bremote\b/i.test(descHead)) return false;
  }

  // If remote is disabled and job is purely remote (not hybrid/onsite)
  if (!modes.has("remote") && isRemote && !isHybrid && !isExplicitOnsite) {
    return false;
  }

  // If onsite is disabled and job is explicitly onsite (not hybrid/remote)
  if (!modes.has("onsite") && isExplicitOnsite && !isHybrid && !isRemote) {
    return false;
  }

  const israelFocused = isIsraelFocusedPreferences(resumePreferences);

  // Smart region-aware remote matching
  if (isRemote) {
    // Reject obvious non-Israel remote regions when Israel-focused
    if (
      israelFocused &&
      NON_ISRAEL_REGION_RE.test(location) &&
      !ISRAEL_LOCATION_RE.test(location)
    ) {
      return false;
    }
    // If user is Israel-focused (and did NOT ask for Global/Worldwide/EMEA),
    // require either an Israel location mention OR an Israeli company board
    if (israelFocused) {
      const mentionsIsrael =
        ISRAEL_LOCATION_RE.test(location) || ISRAEL_LOCATION_RE.test(descHead);
      if (mentionsIsrael || job.isIsraeliCompany) {
        return true;
      }
      return false;
    }
  }

  if (customLocRe) {
    if (customLocRe.test(location)) return true;
    // Also allow broad Israel matches when user listed specific Israeli cities
    if (israelFocused && /\b(israel|central|center)\b/i.test(location)) {
      return true;
    }
    return false;
  }

  return isEligibleLocation(location);
}

function filterJobsForUser(rawJobs, resumePreferences) {
  const includeRoleRe =
    buildKeywordRegex(resumePreferences.targetRoles) || INCLUDE_ROLE_RE;
  const userExcludeRe = buildKeywordRegex(resumePreferences.excludeRoles);
  const seniorityExcludeRe = buildSeniorityExcludeRegex(
    resumePreferences.seniorityLevels,
  );
  const customLocRe = buildKeywordRegex(resumePreferences.targetLocations);

  return rawJobs.filter((job) => {
    const title = job.position || "";
    if (!includeRoleRe.test(title)) return false;
    if (seniorityExcludeRe && seniorityExcludeRe.test(title)) return false;
    if (userExcludeRe && userExcludeRe.test(title)) return false;
    if (
      !userExcludeRe &&
      BASE_NOISE_EXCLUDE_RE.test(title) &&
      !(
        resumePreferences.targetRoles.length > 0 &&
        buildKeywordRegex(resumePreferences.targetRoles)?.test(title)
      )
    ) {
      return false;
    }
    return matchesLocationAndWorkMode(job, resumePreferences, customLocRe);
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

async function runWithConcurrency(items, limit, worker) {
  const results = [];
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = items[idx++];
      const res = await worker(current);
      if (Array.isArray(res)) results.push(...res);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => next()),
  );
  return results;
}

async function discoverFromGreenhouse() {
  return runWithConcurrency(
    GREENHOUSE_BOARDS,
    12,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const data = await fetchJson(
          `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
          { timeoutMs: 15_000 },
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

          boardResults.push({
            company,
            position: title.trim(),
            location: location.trim() || "Central Israel",
            url: job.absolute_url,
            jobSource: "Greenhouse",
            description: plainDesc,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip boards that are unavailable or moved
      }
      return boardResults;
    },
  );
}

function isEligibleLocation(location) {
  if (!INCLUDE_LOCATION_RE.test(location)) return false;
  if (
    /\bremote\b/i.test(location) &&
    NON_ISRAEL_REGION_RE.test(location) &&
    !/\b(israel|emea|global|worldwide|anywhere)\b/i.test(location)
  ) {
    return false;
  }
  return true;
}

async function discoverFromLever() {
  return runWithConcurrency(
    LEVER_BOARDS,
    10,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const jobs = await fetchJson(
          `https://api.lever.co/v0/postings/${slug}?mode=json`,
          { timeoutMs: 15_000 },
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

          boardResults.push({
            company,
            position: title.trim(),
            location: location.trim() || "Central Israel",
            url,
            jobSource: "Lever",
            description: plainDesc,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
      return boardResults;
    },
  );
}

async function discoverFromAshby() {
  return runWithConcurrency(
    ASHBY_BOARDS,
    10,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const data = await fetchJson(
          `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
          { timeoutMs: 15_000 },
        );
        for (const job of data.jobs || []) {
          const title = job.title || "";
          const location =
            job.location || (job.isRemote ? "Remote (Global)" : "");
          const url = job.jobUrl || job.applyUrl;
          if (!title || !url) continue;

          const plainDesc = String(
            job.descriptionPlain || job.descriptionHtml || "",
          )
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          boardResults.push({
            company,
            position: title.trim(),
            location: location.trim() || "Remote",
            url,
            jobSource: "Ashby",
            description: plainDesc,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
      return boardResults;
    },
  );
}

async function discoverFromSmartRecruiters() {
  return runWithConcurrency(
    SMARTRECRUITERS_BOARDS,
    6,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const data = await fetchJson(
          `https://api.smartrecruiters.com/v1/companies/${slug}/postings?limit=100`,
          { timeoutMs: 15_000 },
        );
        for (const job of data.content || []) {
          const title = job.name || "";
          const city = job.location?.city || "";
          const country = job.location?.country || "";
          const remoteFlag = job.location?.remote ? " (Remote)" : "";
          const location =
            [city, country].filter(Boolean).join(", ") + remoteFlag;
          const url =
            job.ref ||
            (job.id
              ? `https://jobs.smartrecruiters.com/${slug}/${job.id}`
              : "");
          if (!title || !url) continue;

          boardResults.push({
            company: job.company?.name || company,
            position: title.trim(),
            location: location.trim() || "Israel",
            url,
            jobSource: "SmartRecruiters",
            description: `${title} at ${company} in ${location || "Israel"} (${job.department?.label || "Engineering"}).`,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
      return boardResults;
    },
  );
}

/**
 * Best-effort direct scraper for Secret Tel Aviv tech jobs (public HTML/RSS).
 * Gracefully returns [] if blocked or markup changes.
 */
async function discoverFromSecretTelAviv() {
  const results = [];
  const urls = [
    "https://jobs.secrettelaviv.com/jobs/?search_keywords=developer&search_region=tel-aviv",
    "https://jobs.secrettelaviv.com/jobs/?search_keywords=devops",
    "https://jobs.secrettelaviv.com/jobs/?search_keywords=software+engineer",
  ];
  for (const pageUrl of urls) {
    try {
      const res = await fetch(pageUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) continue;
      const html = await res.text();
      const blocks = html.split(/<li[^>]*class="[^"]*job_listing[^"]*"[^>]*>/i).slice(1);
      for (const block of blocks) {
        const hrefMatch = block.match(/href="(https?:\/\/jobs\.secrettelaviv\.com\/job\/[^"]+)"/i);
        const titleMatch = block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
        const companyMatch = block.match(/class="[^"]*company[^"]*"[^>]*>[\s\S]*?<strong[^>]*>([\s\S]*?)<\/strong>/i);
        const locMatch = block.match(/class="[^"]*location[^"]*"[^>]*>([\s\S]*?)<\/div>/i);

        const url = hrefMatch?.[1] || "";
        const title = decodeHtmlEntities(
          String(titleMatch?.[1] || "").replace(/<[^>]+>/g, " "),
        );
        const company = decodeHtmlEntities(
          String(companyMatch?.[1] || "").replace(/<[^>]+>/g, " "),
        );
        const location = decodeHtmlEntities(
          String(locMatch?.[1] || "Tel Aviv, Israel").replace(/<[^>]+>/g, " "),
        );
        if (!url || !title || !company) continue;
        results.push({
          company,
          position: title,
          location: location || "Tel Aviv, Israel",
          url,
          jobSource: "Secret Tel Aviv",
          description: `${title} at ${company} in ${location || "Tel Aviv, Israel"} (discovered via Secret Tel Aviv Jobs).`,
          isIsraeliCompany: true,
        });
      }
    } catch {
      // Non-fatal
    }
  }
  return results;
}

/**
 * Best-effort direct scraper for Drushim.co.il Hi-Tech category (public HTML).
 * Gracefully returns [] if blocked or markup changes.
 */
async function discoverFromDrushim() {
  const results = [];
  try {
    const res = await fetch("https://www.drushim.co.il/jobs/cat6/", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const linkMatches = html.matchAll(
      /<a[^>]+href="(\/job\/\d+\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
    );
    const seen = new Set();
    for (const m of linkMatches) {
      const relUrl = m[1];
      const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, " "));
      if (!relUrl || !title || title.length < 4 || seen.has(relUrl)) continue;
      seen.add(relUrl);
      results.push({
        company: "Israeli Tech Company (Drushim)",
        position: title,
        location: "Central Israel",
        url: `https://www.drushim.co.il${relUrl}`,
        jobSource: "Drushim",
        description: `${title} in Israel (discovered via Drushim Hi-Tech).`,
        isIsraeliCompany: true,
      });
      if (results.length >= 40) break;
    }
  } catch {
    // Non-fatal
  }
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

function buildLinkedInQueriesForUser(resumePreferences) {
  const primaryLoc =
    resumePreferences.targetLocations[0] || "Tel Aviv, Israel";
  const israelFocused = isIsraelFocusedPreferences(resumePreferences);
  const secondaryLoc = israelFocused ? "Israel" : primaryLoc;

  const levels =
    resumePreferences.seniorityLevels.length > 0
      ? resumePreferences.seniorityLevels
      : ["junior"];
  const onlyJunior = levels.length === 1 && levels[0] === "junior";
  const prefix = onlyJunior ? "Junior " : "";

  const baseRoles =
    resumePreferences.targetRoles.length > 0
      ? resumePreferences.targetRoles.slice(0, 5)
      : [
          "DevOps Engineer",
          "Full Stack Developer",
          "Backend Engineer",
          "Frontend Engineer",
          "Software Engineer",
        ];

  const queries = [];
  const seen = new Set();
  for (let i = 0; i < baseRoles.length; i++) {
    const role = baseRoles[i];
    const kw = `${prefix}${role}`.trim();
    const loc = i % 2 === 0 ? primaryLoc : secondaryLoc;
    const key = `${kw.toLowerCase()}::${loc.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      queries.push({ keywords: kw, location: loc });
    }
  }
  return queries.slice(0, 6);
}

/**
 * Best-effort discovery from LinkedIn's public guest job search cards (past 7 days),
 * dynamically driven by each user's search criteria with pagination (start=0, 25).
 * Cached across users within a single run. Gracefully returns [] if rate-limited.
 */
async function discoverFromLinkedInForUser(resumePreferences, queryCache) {
  const queries = buildLinkedInQueriesForUser(resumePreferences);
  const israelFocused = isIsraelFocusedPreferences(resumePreferences);
  const results = [];

  for (const { keywords, location } of queries) {
    for (const start of ["0", "25"]) {
      const cacheKey = `${keywords.toLowerCase()}::${location.toLowerCase()}::${start}`;
      if (queryCache.has(cacheKey)) {
        results.push(...queryCache.get(cacheKey));
        continue;
      }

      const pageResults = [];
      try {
        const params = new URLSearchParams({
          keywords,
          location,
          f_TPR: "r604800", // Past 7 days
          start,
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
        if (!res.ok) {
          queryCache.set(cacheKey, []);
          continue;
        }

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

          pageResults.push({
            company,
            position: title,
            location: loc,
            url,
            jobSource: "LinkedIn",
            description: `${title} at ${company} in ${loc} (discovered via LinkedIn public job search for "${keywords}").`,
            isIsraeliCompany: israelFocused || ISRAEL_LOCATION_RE.test(loc),
          });
        }
      } catch {
        // Non-fatal: LinkedIn may rate-limit cloud runner IPs
      }

      queryCache.set(cacheKey, pageResults);
      results.push(...pageResults);
      if (pageResults.length < 15) break; // No more pages for this query
    }
  }
  return results;
}

function resolveRemotiveCategories(resumePreferences) {
  const cats = new Set(["software-dev"]);
  const text = [
    resumePreferences.preferredTrack,
    ...(resumePreferences.targetRoles || []),
  ]
    .join(" ")
    .toLowerCase();
  if (/(devops|sre|infra|platform|cloud|auto|auto)/.test(text)) {
    cats.add("devops");
  }
  if (/(qa|test|quality)/.test(text)) cats.add("qa");
  if (/(data|ml|ai|analytics)/.test(text)) cats.add("data");
  if (/(product)/.test(text)) cats.add("product");
  return Array.from(cats);
}

async function discoverFromRemotiveForUser(resumePreferences, remotiveCache) {
  const categories = resolveRemotiveCategories(resumePreferences);
  const results = [];
  for (const category of categories) {
    if (remotiveCache.has(category)) {
      results.push(...remotiveCache.get(category));
      continue;
    }
    const catResults = [];
    try {
      const data = await fetchJson(
        `https://remotive.com/api/remote-jobs?category=${category}&limit=30`,
        { timeoutMs: 15_000 },
      );
      for (const job of data.jobs || []) {
        const title = job.title || "";
        const location = job.candidate_required_location || "Remote";
        if (!title || !job.url) continue;
        catResults.push({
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
          isIsraeliCompany: ISRAEL_LOCATION_RE.test(location),
        });
      }
    } catch {
      // Non-fatal
    }
    remotiveCache.set(category, catResults);
    results.push(...catResults);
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

function describeSeniorityForPrompt(seniorityLevels) {
  if (!Array.isArray(seniorityLevels) || seniorityLevels.length === 0) {
    return "Junior / Entry-Level (0–2 years experience)";
  }
  const map = {
    intern: "Intern / Student",
    junior: "Junior / Entry-Level (0–2 years)",
    mid: "Mid-Level (2–4 years)",
    senior: "Senior (5+ years)",
    lead: "Lead / Staff / Principal",
  };
  return seniorityLevels.map((l) => map[l] || l).join(", ");
}

function describeWorkModesForPrompt(workModes, israelFocused) {
  if (!Array.isArray(workModes) || workModes.length === 0) {
    return israelFocused
      ? "Remote (Israeli company), Hybrid, or On-site"
      : "Remote, Hybrid, or On-site";
  }
  const map = {
    remote: israelFocused ? "Remote (Israeli company / Israel-based)" : "Remote",
    hybrid: "Hybrid",
    onsite: "On-site",
  };
  return workModes.map((m) => map[m] || m).join(", ");
}

async function runSingleGeminiSearchQuery(prompt, geminiApiKey, isIsraeli) {
  try {
    const raw = await callGemini(
      {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
      },
      geminiApiKey,
    );

    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (j) =>
          j &&
          typeof j.company === "string" &&
          typeof j.position === "string" &&
          typeof j.url === "string" &&
          /^https?:\/\//i.test(j.url),
      )
      .map((j) => ({
        company: j.company.trim(),
        position: j.position.trim(),
        location: String(j.location || "Israel").trim(),
        url: j.url.trim(),
        jobSource: "Web Search",
        description: String(j.description || "").trim().slice(0, 1800),
        isIsraeliCompany: isIsraeli || ISRAEL_LOCATION_RE.test(j.location || ""),
      }));
  } catch (err) {
    console.warn("Gemini Google Search query failed:", err.message);
    return [];
  }
}

async function discoverFromGeminiSearchForUser(
  resumePreferences,
  geminiApiKey = GEMINI_API_KEY,
) {
  const enabled = resumePreferences.enableGeminiSearch || ENABLE_GEMINI_SEARCH;
  if (!enabled || !geminiApiKey) return [];

  const israelFocused = isIsraelFocusedPreferences(resumePreferences);
  const seniorityDesc = describeSeniorityForPrompt(
    resumePreferences.seniorityLevels,
  );
  const workModesDesc = describeWorkModesForPrompt(
    resumePreferences.workModes,
    israelFocused,
  );
  const rolesDesc =
    resumePreferences.targetRoles.length > 0
      ? resumePreferences.targetRoles.join(", ")
      : "DevOps Engineer, Infrastructure Automation Engineer, Full-Stack Developer, Backend Engineer, Frontend Engineer, Software Engineer";
  const locsDesc =
    resumePreferences.targetLocations.length > 0
      ? resumePreferences.targetLocations.join(", ")
      : "Tel Aviv, Central Israel (Ramat Gan, Herzliya, Petah Tikva, Ra'anana), Remote Israel";

  const jsonSchema = `Return ONLY a raw JSON array (no markdown fences) of up to 10 real, currently open job postings with exact keys:
[
  {
    "company": "string",
    "position": "string",
    "location": "string",
    "url": "https://...",
    "description": "2-3 sentence summary of stack, seniority, and work mode from the posting"
  }
]
Only include postings with real, direct http(s) career/job URLs you actually found via search. Do NOT invent URLs.`;

  const prompts = [
    `Search across Israeli ATS career boards (site:comeet.com/jobs OR site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) for currently open ${seniorityDesc} roles matching: ${rolesDesc}. Locations: ${locsDesc}. Acceptable work modes: ${workModesDesc}.\n\n${jsonSchema}`,
    `Search across Israeli tech job boards (Secret Tel Aviv, Drushim, GotFriends, AllJobs, LinkedIn Israel) for currently open ${seniorityDesc} roles matching: ${rolesDesc}. Locations: ${locsDesc}. Acceptable work modes: ${workModesDesc}.\n\n${jsonSchema}`,
    `Search for currently open ${seniorityDesc} tech roles directly on Israeli startup and mid-size tech company career pages in ${locsDesc} matching: ${rolesDesc}. Acceptable work modes: ${workModesDesc}.\n\n${jsonSchema}`,
  ];

  const batches = await Promise.all(
    prompts.map((p) =>
      runSingleGeminiSearchQuery(p, geminiApiKey, israelFocused),
    ),
  );
  return batches.flat();
}

function prioritizeAndBalanceCandidates(candidates, resumePreferences) {
  const primaryLoc = (resumePreferences.targetLocations[0] || "Tel Aviv").trim();
  const primaryLocRe = primaryLoc ? new RegExp(escapeRegExp(primaryLoc), "i") : null;
  const exactRoleRe = buildKeywordRegex(resumePreferences.targetRoles);

  const scorePriority = (job) => {
    let score = 0;
    if (primaryLocRe && primaryLocRe.test(job.location || "")) score += 4;
    if (exactRoleRe && exactRoleRe.test(job.position || "")) score += 3;
    if (job.jobSource === "Web Search" || job.jobSource === "LinkedIn") score += 2;
    if (job.isIsraeliCompany) score += 1;
    return score;
  };

  // Group by source and sort each source bucket by priority descending
  const bySource = new Map();
  for (const job of candidates) {
    const src = job.jobSource || "Other";
    if (!bySource.has(src)) bySource.set(src, []);
    bySource.get(src).push(job);
  }
  for (const list of bySource.values()) {
    list.sort((a, b) => scorePriority(b) - scorePriority(a));
  }

  // Round-robin interleave across sources so every source gets fair representation
  const buckets = Array.from(bySource.values());
  const balanced = [];
  let added = true;
  let round = 0;
  while (added && balanced.length < MAX_SCORE_CANDIDATES) {
    added = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        balanced.push(bucket[round]);
        added = true;
        if (balanced.length >= MAX_SCORE_CANDIDATES) break;
      }
    }
    round += 1;
  }
  return balanced;
}

async function scoreBatchWithGemini(
  batch,
  masterResume,
  resumePreferences,
  forcedTrack,
  geminiApiKey,
) {
  const candidateName = masterResume.contact?.fullName || "the candidate";
  const israelFocused = isIsraelFocusedPreferences(resumePreferences);

  const prefLines = [];
  if (forcedTrack) {
    prefLines.push(
      `- User prefers the "${forcedTrack}" resume track (favor roles aligned with "${forcedTrack}").`,
    );
  }
  prefLines.push(
    `- Target seniority levels: ${describeSeniorityForPrompt(resumePreferences.seniorityLevels)}.`,
  );
  prefLines.push(
    `- Target work modes: ${describeWorkModesForPrompt(resumePreferences.workModes, israelFocused)}.`,
  );
  if (resumePreferences.targetLocations.length > 0) {
    prefLines.push(
      `- Target locations (ordered by preference, prioritize "${resumePreferences.targetLocations[0]}"): ${resumePreferences.targetLocations.join(", ")}.`,
    );
  }
  if (israelFocused) {
    prefLines.push(
      `- For remote roles, strongly prefer Israeli companies or Israel-based remote roles; penalize non-Israel global/US/EU-only remote roles.`,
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
      ? `\nUSER SEARCH & RESUME PREFERENCES:\n${prefLines.join("\n")}\n`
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
  batch.map((c, idx) => ({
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

For each posting, evaluate fit strictly based on ${candidateName}'s verified background, target seniority levels, work modes, and location preferences above.
Return a JSON array of objects with:
- "index": number (matching input index)
- "fitScore": integer 0-100 (penalize heavily if seniority, work mode, location, or stack clearly mismatches the resume/preferences)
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
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter(
      (item) =>
        typeof item.index === "number" &&
        batch[item.index] &&
        Number.isFinite(Number(item.fitScore)),
    )
    .map((item) => ({
      ...batch[item.index],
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

  const allScored = [];
  for (let offset = 0; offset < candidates.length; offset += SCORE_BATCH_SIZE) {
    const batch = candidates.slice(offset, offset + SCORE_BATCH_SIZE);
    try {
      const scoredBatch = await scoreBatchWithGemini(
        batch,
        masterResume,
        resumePreferences,
        forcedTrack,
        geminiApiKey,
      );
      allScored.push(...scoredBatch);
    } catch (err) {
      console.warn(
        `[JobTrack Agent] Gemini scoring batch ${offset / SCORE_BATCH_SIZE + 1} failed:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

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

async function scrapeStaticBoards() {
  const [ghJobs, leverJobs, ashbyJobs, srJobs, secretTlvJobs, drushimJobs] =
    await Promise.all([
      discoverFromGreenhouse(),
      discoverFromLever(),
      discoverFromAshby(),
      discoverFromSmartRecruiters(),
      discoverFromSecretTelAviv(),
      discoverFromDrushim(),
    ]);

  console.log(
    `[JobTrack Agent] Static boards — Greenhouse: ${ghJobs.length}, Lever: ${leverJobs.length}, Ashby: ${ashbyJobs.length}, SmartRecruiters: ${srJobs.length}, Secret Tel Aviv: ${secretTlvJobs.length}, Drushim: ${drushimJobs.length}`,
  );

  return [
    ...secretTlvJobs,
    ...drushimJobs,
    ...ghJobs,
    ...leverJobs,
    ...ashbyJobs,
    ...srJobs,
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
  staticBoardJobs,
  linkedInCache,
  remotiveCache,
  scoredCache,
  mode,
}) {
  const cachePrefix = userId ? `${userId}::` : "";

  const [linkedInJobs, remotiveJobs, geminiSearchJobs] = await Promise.all([
    discoverFromLinkedInForUser(resumePreferences, linkedInCache),
    discoverFromRemotiveForUser(resumePreferences, remotiveCache),
    discoverFromGeminiSearchForUser(resumePreferences, geminiApiKey),
  ]);

  console.log(
    `[${userLabel}] Dynamic sources — LinkedIn: ${linkedInJobs.length}, Remotive: ${remotiveJobs.length}, Gemini Web Search: ${geminiSearchJobs.length}`,
  );

  const userRawJobs = [
    ...geminiSearchJobs,
    ...linkedInJobs,
    ...staticBoardJobs,
    ...remotiveJobs,
  ];

  const filteredJobs = filterJobsForUser(userRawJobs, resumePreferences);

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

  const prioritizedCandidates = prioritizeAndBalanceCandidates(
    freshCandidates,
    resumePreferences,
  );

  console.log(
    `[${userLabel}] Eligible: ${filteredJobs.length}, Fresh: ${freshCandidates.length}, Scoring: ${prioritizedCandidates.length} (skipped ${skippedFromCache} cached, minScore=${minFitScore}, track=${resumePreferences.preferredTrack}, seniority=${resumePreferences.seniorityLevels.join("+") || "default"}, modes=${resumePreferences.workModes.join("+") || "any"})`,
  );

  const shouldNotifyOnEmpty =
    NOTIFY_ON_EMPTY || Boolean(resumePreferences.notifyOnEmpty);

  if (prioritizedCandidates.length === 0) {
    if (!DRY_RUN && shouldNotifyOnEmpty) {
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
    prioritizedCandidates,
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
    } else if (!DRY_RUN && createdJobs.length === 0 && shouldNotifyOnEmpty) {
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
    if (!DRY_RUN && createdJobs.length === 0 && shouldNotifyOnEmpty) {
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

    const staticBoardJobs = await scrapeStaticBoards();
    const linkedInCache = new Map();
    const remotiveCache = new Map();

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
          staticBoardJobs,
          linkedInCache,
          remotiveCache,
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
  const staticBoardJobs = await scrapeStaticBoards();

  await processUserDiscovery({
    userId: "",
    userLabel: masterResume.contact?.fullName || "JobTrack Agent",
    masterResume,
    geminiApiKey: GEMINI_API_KEY,
    minFitScore,
    resumePreferences,
    existingUrls: existing.urls,
    existingKeys: existing.keys,
    staticBoardJobs,
    linkedInCache: new Map(),
    remotiveCache: new Map(),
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
