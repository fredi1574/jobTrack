import "server-only";

export interface AutoApplyTriggerResult {
  ok: boolean;
  status: number;
  message?: string;
  error?: string;
}

function getGitHubRepo(): string | undefined {
  return (
    process.env.GITHUB_REPO?.trim() ||
    process.env.GITHUB_REPOSITORY?.trim() ||
    undefined
  );
}

export function isAutoApplyConfigured(): boolean {
  return Boolean(process.env.GITHUB_ACTIONS_TOKEN?.trim() && getGitHubRepo());
}

export async function triggerAutoApplyWorkflow(params: {
  applicationId: string;
  userId: string;
  dryRun?: boolean;
}): Promise<AutoApplyTriggerResult> {
  const token = process.env.GITHUB_ACTIONS_TOKEN?.trim();
  const repo = getGitHubRepo();
  const workflowFile =
    process.env.GITHUB_AUTO_APPLY_WORKFLOW_FILE?.trim() || "auto-apply.yml";
  const ref = process.env.GITHUB_WORKFLOW_REF?.trim() || "main";

  if (!token || !repo) {
    return {
      ok: false,
      status: 503,
      error:
        "Auto-Apply runner is not configured (missing GITHUB_ACTIONS_TOKEN or GITHUB_REPO).",
    };
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${encodeURIComponent(workflowFile)}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ref,
          inputs: {
            application_id: params.applicationId,
            user_id: params.userId,
            dry_run: String(Boolean(params.dryRun)),
          },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Auto-apply workflow dispatch failed:", res.status, errText);
      return {
        ok: false,
        status: 502,
        error: `GitHub Actions dispatch failed (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      status: 202,
      message: params.dryRun
        ? "Auto-Apply dry-run started! You'll get a Telegram update once the form is checked."
        : "Auto-Apply started! You'll get a Telegram update once submitted (or if a CAPTCHA needs you).",
    };
  } catch (error) {
    console.error("Auto-apply dispatch error:", error);
    return {
      ok: false,
      status: 500,
      error: "Failed to start Auto-Apply runner.",
    };
  }
}
