import fs from "node:fs";
import path from "node:path";

export const CACHE_TTL_DAYS = 14;
export const SCORED_CACHE_PATH = path.resolve(
  process.cwd(),
  "agent/.cache/scored-jobs.json",
);

export function loadScoredCache(cachePath = SCORED_CACHE_PATH) {
  if (!fs.existsSync(cachePath)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(cachePath, "utf8"));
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

export function saveScoredCache(cache, cachePath = SCORED_CACHE_PATH) {
  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), "utf8");
  } catch (err) {
    console.warn("Could not save scored-jobs cache:", err.message);
  }
}
