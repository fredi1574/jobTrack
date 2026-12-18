#!/usr/bin/env node
/**
 * JobTrack Autonomous Job-Discovery & Tailored-Resume Agent
 *
 * Designed for GitHub Actions (daily schedule) or local runs:
 *   node agent/discover-jobs.mjs --dry-run
 *   node agent/discover-jobs.mjs --max 5
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CACHE_TTL_DAYS,
  loadScoredCache,
  saveScoredCache,
} from "./lib/cache.mjs";
import {
  deletePdfFromVercelBlob,
  dispatchRunnerJob,
  generateTailoredPdf,
  logApplicationToJobTrack,
  recordRunnerAgentRun,
  sendEmptyRunNotification,
  sendJobAlertNotifications,
  sendRunnerEmptyRunNotification,
  sendRunnerErrorNotification,
  uploadPdfToVercelBlob,
} from "./lib/delivery.mjs";
import {
  DEFAULT_RESUME_PREFERENCES,
  filterJobsForUser,
  normalizeResumePreferences,
  prioritizeAndBalanceCandidates,
} from "./lib/filters.mjs";
import {
  discoverFromGeminiSearchForUser,
  scoreAndTailorCandidates,
} from "./lib/gemini.mjs";
import {
  fetchJobTrackJson,
  loadLocalEnv,
  normalizeKey,
} from "./lib/http.mjs";
import {
  discoverFromLinkedInForUser,
  discoverFromRemotiveForUser,
  scrapeStaticBoards,
} from "./lib/sources.mjs";

loadLocalEnv();

const cliArgs = process.argv.slice(2);
const DRY_RUN = cliArgs.includes("--dry-run") || process.env.DRY_RUN === "true";
const NOTIFY_ON_EMPTY = process.env.NOTIFY_ON_EMPTY === "true";
const TARGET_USER_ID = (process.env.TARGET_USER_ID || "").trim();
const maxIdx = cliArgs.indexOf("--max");
const rawMaxJobs = Number(
  (maxIdx !== -1 ? cliArgs[maxIdx + 1] : null) ||
    process.env.MAX_JOBS_PER_RUN ||
    5,
);
const MAX_JOBS =
  Number.isFinite(rawMaxJobs) && rawMaxJobs >= 1
    ? Math.min(50, Math.round(rawMaxJobs))
    : 5;
const RAW_MIN_FIT_SCORE_OVERRIDE = (process.env.MIN_FIT_SCORE || "").trim();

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

const apiCtx = { baseUrl: BASE_URL, apiKey: API_KEY, runnerSecret: RUNNER_SECRET };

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
  const profileHash = crypto
    .createHash("sha256")
    .update(JSON.stringify({ masterResume, resumePreferences }))
    .digest("hex")
    .slice(0, 12);
  const cachePrefix = `${userId ? `${userId}::` : ""}${profileHash}::`;

  const [linkedInJobs, remotiveJobs, geminiSearchJobs] = await Promise.all([
    discoverFromLinkedInForUser(resumePreferences, linkedInCache),
    discoverFromRemotiveForUser(resumePreferences, remotiveCache),
    discoverFromGeminiSearchForUser(resumePreferences, {
      apiKey: geminiApiKey,
      model: GEMINI_MODEL,
      forceEnable: ENABLE_GEMINI_SEARCH,
    }),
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
    const cached = scoredCache[cacheKey];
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
        await sendEmptyRunNotification(apiCtx, {
          totalRaw: filteredJobs.length,
          freshCount: 0,
          minFitScore,
        });
      } else {
        await sendRunnerEmptyRunNotification(apiCtx, userId, {
          totalRaw: filteredJobs.length,
          freshCount: 0,
          minFitScore,
        });
      }
    }
    return {
      totalRaw: filteredJobs.length,
      freshCount: 0,
      matchedCount: 0,
      createdCount: 0,
    };
  }

  const { matches: rankedMatches, allScored } = await scoreAndTailorCandidates(
    prioritizedCandidates,
    masterResume,
    minFitScore,
    resumePreferences,
    { apiKey: geminiApiKey, model: GEMINI_MODEL, maxJobs: MAX_JOBS },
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
      const resumeUrl = pdfExists
        ? await uploadPdfToVercelBlob(outPath, BLOB_TOKEN)
        : null;
      const resumeFileLabel = pdfExists ? fileName : null;

      if (mode === "runner") {
        const res = await dispatchRunnerJob(
          apiCtx,
          userId,
          job,
          resumeUrl,
          resumeFileLabel,
        );
        if (res.created) {
          createdJobs.push(job);
        } else if (res.duplicate && resumeUrl) {
          await deletePdfFromVercelBlob(resumeUrl, BLOB_TOKEN);
        }
      } else {
        if (!API_KEY) {
          throw new Error("JOBTRACK_API_KEY is required for non-dry-run mode.");
        }
        const res = await logApplicationToJobTrack(
          apiCtx,
          job,
          resumeUrl,
          resumeFileLabel,
        );
        if (res.created) {
          createdJobs.push({
            ...job,
            applicationId: res.application?.id || null,
            resumeUrl: resumeUrl || null,
          });
        } else if (res.duplicate && resumeUrl) {
          await deletePdfFromVercelBlob(resumeUrl, BLOB_TOKEN);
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
      await sendJobAlertNotifications(apiCtx, createdJobs);
      console.log(
        `[${userLabel}] Logged ${createdJobs.length} applications and sent ${createdJobs.length} interactive Telegram alert(s).`,
      );
    } else if (!DRY_RUN && createdJobs.length === 0 && shouldNotifyOnEmpty) {
      await sendEmptyRunNotification(apiCtx, {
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
      await sendRunnerEmptyRunNotification(apiCtx, userId, {
        totalRaw: filteredJobs.length,
        freshCount: freshCandidates.length,
        minFitScore,
      });
    }
  }

  return {
    totalRaw: filteredJobs.length,
    freshCount: freshCandidates.length,
    matchedCount: rankedMatches.length,
    createdCount: createdJobs.length,
  };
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
    const runnerUsersUrl = TARGET_USER_ID
      ? `${BASE_URL}/api/v1/runner/users?userId=${encodeURIComponent(TARGET_USER_ID)}`
      : `${BASE_URL}/api/v1/runner/users`;
    const data = await fetchJobTrackJson(runnerUsersUrl, {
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
    const triggerType = TARGET_USER_ID ? "manual" : "scheduled";
    for (const user of users) {
      const startedAt = new Date().toISOString();
      const parsedOverride =
        RAW_MIN_FIT_SCORE_OVERRIDE !== ""
          ? Number(RAW_MIN_FIT_SCORE_OVERRIDE)
          : Number.NaN;
      const overrideScore =
        Number.isFinite(parsedOverride) &&
        parsedOverride >= 0 &&
        parsedOverride <= 100
          ? Math.round(parsedOverride)
          : user.minFitScore;
      try {
        const stats = await processUserDiscovery({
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
        if (!DRY_RUN) {
          await recordRunnerAgentRun(apiCtx, {
            userId: user.id,
            trigger: triggerType,
            status: "completed",
            totalRaw: stats?.totalRaw ?? 0,
            freshCount: stats?.freshCount ?? 0,
            matchedCount: stats?.matchedCount ?? 0,
            createdCount: stats?.createdCount ?? 0,
            minFitScore: overrideScore,
            startedAt,
            finishedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        failedCount += 1;
        const errMsg = err instanceof Error ? err.message : String(err);
        console.error(
          `[JobTrack Agent] Failed for user ${user.name || user.id}:`,
          errMsg,
        );
        if (!DRY_RUN) {
          await Promise.all([
            sendRunnerErrorNotification(apiCtx, user.id, errMsg),
            recordRunnerAgentRun(apiCtx, {
              userId: user.id,
              trigger: triggerType,
              status: "failed",
              minFitScore: overrideScore,
              errorMessage: errMsg.slice(0, 1000),
              startedAt,
              finishedAt: new Date().toISOString(),
            }),
          ]);
        }
      }
    }

    if (!DRY_RUN) {
      saveScoredCache(scoredCache);
    }
    if (
      (TARGET_USER_ID && failedCount > 0) ||
      (users.length > 0 && failedCount === users.length)
    ) {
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
