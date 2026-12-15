import "server-only";

import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

const WORKFLOW_FILE = "daily-job-agent.yml";
const DEFAULT_GITHUB_REPO = "fredi1574/jobTrack";
const COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes per user

export function isManualJobSearchConfigured(): boolean {
  return Boolean(process.env.GITHUB_ACTIONS_TOKEN?.trim());
}

export interface TriggerJobSearchResult {
  ok: boolean;
  status: number;
  message?: string;
  error?: string;
  cooldownRemainingSeconds?: number;
}

export async function triggerManualJobSearch(
  userId: string,
): Promise<TriggerJobSearchResult> {
  const token = process.env.GITHUB_ACTIONS_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      status: 503,
      error:
        "Manual job search is not configured on the server yet (missing GITHUB_ACTIONS_TOKEN).",
    };
  }

  // Verify the user has both a master resume and a Gemini API key (or owner fallback)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      masterResume: true,
      geminiApiKeyEncrypted: true,
      lastManualSearchAt: true,
    },
  });

  if (!user) {
    return { ok: false, status: 404, error: "User not found." };
  }

  if (!user.masterResume) {
    return {
      ok: false,
      status: 400,
      error:
        "Please upload or save your Master Resume in Settings before running a job search.",
    };
  }

  const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim() || null;
  const hasOwnerFallback = Boolean(
    ownerId && userId === ownerId && process.env.GEMINI_API_KEY?.trim(),
  );
  const hasUserGeminiKey = Boolean(
    user.geminiApiKeyEncrypted && decryptSecret(user.geminiApiKeyEncrypted),
  );

  if (!hasUserGeminiKey && !hasOwnerFallback) {
    return {
      ok: false,
      status: 400,
      error:
        "Please add your Gemini API key in Settings before running a job search.",
    };
  }

  // DB-backed per-user cooldown check (survives serverless cold starts)
  const now = Date.now();
  const lastAt = user.lastManualSearchAt?.getTime();
  if (lastAt && now - lastAt < COOLDOWN_MS) {
    const remainingSec = Math.ceil((COOLDOWN_MS - (now - lastAt)) / 1000);
    const remainingMin = Math.ceil(remainingSec / 60);
    return {
      ok: false,
      status: 429,
      cooldownRemainingSeconds: remainingSec,
      error: `You recently started a job search. Please wait ~${remainingMin} minute${remainingMin === 1 ? "" : "s"} before running again.`,
    };
  }

  const repo = process.env.GITHUB_REPO?.trim() || DEFAULT_GITHUB_REPO;
  const ref = process.env.GITHUB_WORKFLOW_REF?.trim() || "main";
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
    "User-Agent": "JobTrack-App",
  };

  // Prevent overlapping runs by checking if a workflow run is already queued/in-progress
  try {
    const runsRes = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/runs?per_page=3`,
      { headers, signal: AbortSignal.timeout(10_000) },
    );
    if (runsRes.ok) {
      const runsData = (await runsRes.json()) as {
        workflow_runs?: Array<{ status?: string }>;
      };
      const hasActiveRun = (runsData.workflow_runs || []).some(
        (run) => run.status === "queued" || run.status === "in_progress",
      );
      if (hasActiveRun) {
        return {
          ok: false,
          status: 429,
          error:
            "A job search is already running right now. Please wait a couple of minutes for it to finish.",
        };
      }
    }
  } catch (err) {
    console.warn("Could not check active GitHub Actions runs:", err);
  }

  // Dispatch the workflow scoped to this user
  try {
    const dispatchRes = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          ref,
          inputs: {
            dry_run: "false",
            max_jobs: "5",
            min_score: "",
            notify_on_empty: "true",
            user_id: userId,
          },
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!dispatchRes.ok) {
      const detail = await dispatchRes.text().catch(() => "");
      console.error(
        `GitHub workflow_dispatch failed (${dispatchRes.status}):`,
        detail,
      );
      return {
        ok: false,
        status: 502,
        error:
          dispatchRes.status === 401 || dispatchRes.status === 403
            ? "GitHub token lacks Actions write permission. Check GITHUB_ACTIONS_TOKEN in Vercel."
            : `Failed to start job search workflow (GitHub HTTP ${dispatchRes.status}).`,
      };
    }

    await prisma.user
      .update({
        where: { id: userId },
        data: { lastManualSearchAt: new Date(now) },
      })
      .catch((err) => {
        console.warn("Could not persist lastManualSearchAt:", err);
      });

    return {
      ok: true,
      status: 202,
      message:
        "Job search started! New matches will appear on your dashboard and via Telegram in 1–2 minutes.",
    };
  } catch (err) {
    console.error("Failed to dispatch GitHub workflow:", err);
    return {
      ok: false,
      status: 502,
      error: "Could not reach GitHub Actions to start the job search.",
    };
  }
}
