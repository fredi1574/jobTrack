import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CACHE_TTL_DAYS, loadScoredCache, saveScoredCache } from "./cache.mjs";

describe("agent scored-jobs cache", () => {
  const tempDirs = [];

  function makeTempCachePath() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jobtrack-cache-"));
    tempDirs.push(dir);
    return path.join(dir, "nested", "scored-jobs.json");
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("returns an empty object when the cache file does not exist", () => {
    const cachePath = makeTempCachePath();
    expect(loadScoredCache(cachePath)).toEqual({});
  });

  it("saves and reloads valid entries while pruning expired or malformed ones", () => {
    const cachePath = makeTempCachePath();
    const now = Date.now();
    const freshDate = new Date(now - 1000 * 60 * 60).toISOString();
    const expiredDate = new Date(
      now - (CACHE_TTL_DAYS + 2) * 24 * 60 * 60 * 1000,
    ).toISOString();

    saveScoredCache(
      {
        "https://example.com/fresh": { score: 88, seenAt: freshDate },
        "https://example.com/expired": { score: 75, seenAt: expiredDate },
        "https://example.com/invalid": { score: "bad", seenAt: freshDate },
      },
      cachePath,
    );

    expect(loadScoredCache(cachePath)).toEqual({
      "https://example.com/fresh": { score: 88, seenAt: freshDate },
    });
  });

  it("returns an empty object when cache JSON is corrupted", () => {
    const cachePath = makeTempCachePath();
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, "{not valid json", "utf8");
    expect(loadScoredCache(cachePath)).toEqual({});
  });
});
