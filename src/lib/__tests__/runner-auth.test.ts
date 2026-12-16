import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { authenticateRunnerRequest } from "../runner-auth";

describe("authenticateRunnerRequest", () => {
  const originalSecret = process.env.JOBTRACK_RUNNER_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JOBTRACK_RUNNER_SECRET;
    } else {
      process.env.JOBTRACK_RUNNER_SECRET = originalSecret;
    }
  });

  it("returns 503 when JOBTRACK_RUNNER_SECRET is not configured", () => {
    delete process.env.JOBTRACK_RUNNER_SECRET;
    const req = new NextRequest("https://example.com/api/runner");
    const result = authenticateRunnerRequest(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(503);
    }
  });

  it("returns 401 when Authorization header is missing or malformed", () => {
    process.env.JOBTRACK_RUNNER_SECRET = "super-secret";
    const missing = authenticateRunnerRequest(
      new NextRequest("https://example.com/api/runner"),
    );
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.response.status).toBe(401);

    const wrongScheme = authenticateRunnerRequest(
      new NextRequest("https://example.com/api/runner", {
        headers: { authorization: "Basic abc123" },
      }),
    );
    expect(wrongScheme.ok).toBe(false);
    if (!wrongScheme.ok) expect(wrongScheme.response.status).toBe(401);
  });

  it("returns 401 when bearer token does not match", () => {
    process.env.JOBTRACK_RUNNER_SECRET = "super-secret";
    const result = authenticateRunnerRequest(
      new NextRequest("https://example.com/api/runner", {
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(401);
  });

  it("returns ok: true when bearer token matches", () => {
    process.env.JOBTRACK_RUNNER_SECRET = "super-secret";
    const result = authenticateRunnerRequest(
      new NextRequest("https://example.com/api/runner", {
        headers: { authorization: "Bearer super-secret" },
      }),
    );
    expect(result).toEqual({ ok: true });
  });
});
