import "server-only";

import { NextResponse } from "next/server";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

function checkInMemoryRateLimit(
  key: string,
  { limit, windowMs }: RateLimitOptions,
): RateLimitResult {
  const now = Date.now();

  // Periodic cleanup to keep memory bounded
  if (memoryBuckets.size > 2000) {
    for (const [k, v] of memoryBuckets.entries()) {
      if (v.resetAt <= now) memoryBuckets.delete(k);
    }
  }

  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: 0,
  };
}

/**
 * Fixed-window rate limiter using Upstash Redis REST API when configured
 * (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`), with a clean
 * in-memory fallback for single-instance/dev deployments.
 */
export async function checkRateLimit(
  key: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (redisUrl && redisToken) {
    try {
      const windowSec = Math.max(1, Math.ceil(options.windowMs / 1000));
      const bucket = Math.floor(Date.now() / options.windowMs);
      const redisKey = `rl:${key}:${bucket}`;

      const res = await fetch(`${redisUrl.replace(/\/+$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["EXPIRE", redisKey, windowSec, "NX"],
        ]),
        signal: AbortSignal.timeout(3_000),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{
          result?: number;
          error?: string;
        }>;
        const rawCount = data?.[0]?.result;
        if (typeof rawCount === "number" && Number.isFinite(rawCount)) {
          const allowed = rawCount <= options.limit;
          const remainingMs = (bucket + 1) * options.windowMs - Date.now();
          const retryAfterSeconds = allowed
            ? 0
            : Math.max(1, Math.ceil(remainingMs / 1000));
          return {
            allowed,
            remaining: Math.max(0, options.limit - rawCount),
            retryAfterSeconds,
          };
        }
        console.warn("Upstash rate limit unexpected pipeline result:", data);
      }
    } catch (err) {
      console.warn("Upstash rate limit fallback to memory:", err);
    }
  }

  return checkInMemoryRateLimit(key, options);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      error: `Too many requests. Please try again in ${retryAfterSeconds}s.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    },
  );
}
