import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isAutoApplyConfigured,
  triggerAutoApplyWorkflow,
} from "../auto-apply-trigger";

describe("auto-apply-trigger", () => {
  const originalToken = process.env.GITHUB_ACTIONS_TOKEN;
  const originalRepo = process.env.GITHUB_REPO;
  const originalRepository = process.env.GITHUB_REPOSITORY;
  const originalWorkflow = process.env.GITHUB_AUTO_APPLY_WORKFLOW_FILE;
  const originalRef = process.env.GITHUB_WORKFLOW_REF;

  afterEach(() => {
    vi.restoreAllMocks();
    const restore = (key: string, val: string | undefined) => {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    };
    restore("GITHUB_ACTIONS_TOKEN", originalToken);
    restore("GITHUB_REPO", originalRepo);
    restore("GITHUB_REPOSITORY", originalRepository);
    restore("GITHUB_AUTO_APPLY_WORKFLOW_FILE", originalWorkflow);
    restore("GITHUB_WORKFLOW_REF", originalRef);
  });

  it("returns 503 when GITHUB_ACTIONS_TOKEN or repo env vars are missing", async () => {
    delete process.env.GITHUB_ACTIONS_TOKEN;
    delete process.env.GITHUB_REPO;
    delete process.env.GITHUB_REPOSITORY;

    expect(isAutoApplyConfigured()).toBe(false);

    const res = await triggerAutoApplyWorkflow({
      applicationId: "app-1",
      userId: "user-1",
    });

    expect(res.ok).toBe(false);
    expect(res.status).toBe(503);
    expect(res.error).toMatch(/not configured/i);
  });

  it("falls back to GITHUB_REPOSITORY when GITHUB_REPO is unset", async () => {
    process.env.GITHUB_ACTIONS_TOKEN = "ghp_test_token";
    delete process.env.GITHUB_REPO;
    delete process.env.GITHUB_WORKFLOW_REF;
    delete process.env.GITHUB_AUTO_APPLY_WORKFLOW_FILE;
    process.env.GITHUB_REPOSITORY = "octo/jobTrack";

    expect(isAutoApplyConfigured()).toBe(true);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const res = await triggerAutoApplyWorkflow({
      applicationId: "app-42",
      userId: "user-7",
      dryRun: true,
    });

    expect(res.ok).toBe(true);
    expect(res.status).toBe(202);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://api.github.com/repos/octo/jobTrack/actions/workflows/auto-apply.yml/dispatches",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      ref: "main",
      inputs: {
        application_id: "app-42",
        user_id: "user-7",
        dry_run: "true",
      },
    });
  });

  it("prefers GITHUB_REPO over GITHUB_REPOSITORY when both are set", async () => {
    process.env.GITHUB_ACTIONS_TOKEN = "ghp_test_token";
    process.env.GITHUB_REPO = "primary/jobTrack";
    process.env.GITHUB_REPOSITORY = "fallback/jobTrack";

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await triggerAutoApplyWorkflow({
      applicationId: "app-1",
      userId: "user-1",
    });

    expect(fetchMock.mock.calls[0][0]).toContain("/repos/primary/jobTrack/");
  });
});
