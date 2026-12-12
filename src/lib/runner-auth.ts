import "server-only";

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export type RunnerAuthResult =
  | { ok: true }
  | { ok: false; response: NextResponse };

export function authenticateRunnerRequest(
  request: NextRequest,
): RunnerAuthResult {
  const expected = process.env.JOBTRACK_RUNNER_SECRET?.trim();
  if (!expected) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "JOBTRACK_RUNNER_SECRET is not configured on the server." },
        { status: 503 },
      ),
    };
  }

  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const provided = match?.[1]?.trim() || "";
  if (!provided) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { ok: true };
}
