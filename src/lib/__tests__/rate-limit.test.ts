import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "../rate-limit";

describe("rate-limit utilities", () => {
  const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
    if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
  });

  it("enforces fixed-window limits in memory and resets after the window", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T10:00:00.000Z"));

    const key = "test-mem-key";
    const opts = { limit: 2, windowMs: 10_000 };

    expect(await checkRateLimit(key, opts)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
    expect(await checkRateLimit(key, opts)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const blocked = await checkRateLimit(key, opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(10);

    vi.advanceTimersByTime(10_001);
    expect(await checkRateLimit(key, opts)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });
  });

  it("uses Upstash Redis pipeline when configured and computes remaining bucket TTL", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com/";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-token";

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T10:00:15.000Z"));

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([{ result: 3 }, { result: 1 }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await checkRateLimit("redis-key", {
      limit: 2,
      windowMs: 60_000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 45,
    });
  });

  it("falls back to in-memory limiting when Upstash returns a pipeline error entry", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.com/";
    process.env.UPSTASH_REDIS_REST_TOKEN = "secret-token";

    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify([{ error: "WRONGTYPE" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const key = "redis-error-fallback-key";
    const opts = { limit: 1, windowMs: 30_000 };

    const first = await checkRateLimit(key, opts);
    const second = await checkRateLimit(key, opts);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
    expect(second.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("extracts client IP from x-forwarded-for, x-real-ip, or falls back to unknown", () => {
    const req1 = new Request("https://example.com", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    expect(getClientIp(req1)).toBe("203.0.113.10");

    const req2 = new Request("https://example.com", {
      headers: { "x-real-ip": "198.51.100.5" },
    });
    expect(getClientIp(req2)).toBe("198.51.100.5");

    const req3 = new Request("https://example.com");
    expect(getClientIp(req3)).toBe("unknown");
  });

  it("builds a 429 NextResponse with Retry-After header", async () => {
    const response = rateLimitResponse(42);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    await expect(response.json()).resolves.toEqual({
      error: "Too many requests. Please try again in 42s.",
    });
  });
});
