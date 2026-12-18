import fs from "node:fs";
import path from "node:path";

export const RETRYABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);

// Load local .env.local then .env if present (no-op in GitHub Actions)
export function loadLocalEnv() {
  for (const fileName of [".env.local", ".env"]) {
    const envPath = path.resolve(process.cwd(), fileName);
    if (!fs.existsSync(envPath)) continue;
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
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function normalizeKey(company, position) {
  return `${String(company || "").trim().toLowerCase()}::${String(position || "").trim().toLowerCase()}`;
}

export function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchJson(url, options = {}) {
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
        err.retryable = false;
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastError = err;
      if (attempt < retries && err?.retryable !== false) {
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
// Limit automatic retries on non-idempotent POST calls to avoid duplicate side effects.
export function fetchJobTrackJson(url, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const defaultRetries = method === "GET" || method === "HEAD" ? 3 : 1;
  return fetchJson(url, {
    retries: defaultRetries,
    retryDelayMs: 2_500,
    timeoutMs: 45_000,
    ...options,
  });
}

export async function runWithConcurrency(items, limit, worker) {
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
