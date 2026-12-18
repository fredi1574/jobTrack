import {
  ASHBY_BOARDS,
  GREENHOUSE_BOARDS,
  LEVER_BOARDS,
  SMARTRECRUITERS_BOARDS,
} from "./boards.mjs";
import {
  ISRAEL_LOCATION_RE,
  isIsraelFocusedPreferences,
} from "./filters.mjs";
import {
  decodeHtmlEntities,
  fetchJson,
  runWithConcurrency,
} from "./http.mjs";

export async function discoverFromGreenhouse() {
  return runWithConcurrency(
    GREENHOUSE_BOARDS,
    12,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const data = await fetchJson(
          `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`,
          { timeoutMs: 15_000 },
        );
        for (const job of data.jobs || []) {
          const title = job.title || "";
          const location = job.location?.name || "";
          if (!title || !job.absolute_url) continue;

          const decodedContent = decodeHtmlEntities(String(job.content || ""));
          const plainDesc = decodeHtmlEntities(
            decodedContent.replace(/<[^>]+>/g, " "),
          ).slice(0, 2200);

          boardResults.push({
            company,
            position: title.trim(),
            location: location.trim() || (isIsraeli ? "Central Israel" : ""),
            url: job.absolute_url,
            jobSource: "Greenhouse",
            description: plainDesc,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip boards that are unavailable or moved
      }
      return boardResults;
    },
  );
}

export async function discoverFromLever() {
  return runWithConcurrency(
    LEVER_BOARDS,
    10,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const jobs = await fetchJson(
          `https://api.lever.co/v0/postings/${slug}?mode=json`,
          { timeoutMs: 15_000 },
        );
        for (const job of Array.isArray(jobs) ? jobs : []) {
          const title = job.text || "";
          const location =
            job.categories?.location || job.workplaceType || "";
          const url = job.hostedUrl || job.applyUrl;
          if (!title || !url) continue;

          const plainDesc = String(job.descriptionPlain || job.description || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          boardResults.push({
            company,
            position: title.trim(),
            location: location.trim() || (isIsraeli ? "Central Israel" : ""),
            url,
            jobSource: "Lever",
            description: plainDesc,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
      return boardResults;
    },
  );
}

export async function discoverFromAshby() {
  return runWithConcurrency(
    ASHBY_BOARDS,
    10,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const data = await fetchJson(
          `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
          { timeoutMs: 15_000 },
        );
        for (const job of data.jobs || []) {
          const title = job.title || "";
          const location =
            job.location || (job.isRemote ? "Remote (Global)" : "");
          const url = job.jobUrl || job.applyUrl;
          if (!title || !url) continue;

          const plainDesc = String(
            job.descriptionPlain || job.descriptionHtml || "",
          )
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2200);

          boardResults.push({
            company,
            position: title.trim(),
            location: location.trim() || "Remote",
            url,
            jobSource: "Ashby",
            description: plainDesc,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
      return boardResults;
    },
  );
}

export async function discoverFromSmartRecruiters() {
  return runWithConcurrency(
    SMARTRECRUITERS_BOARDS,
    6,
    async ({ slug, company, isIsraeli }) => {
      const boardResults = [];
      try {
        const data = await fetchJson(
          `https://api.smartrecruiters.com/v1/companies/${slug}/postings?limit=100`,
          { timeoutMs: 15_000 },
        );
        for (const job of data.content || []) {
          const title = job.name || "";
          const city = job.location?.city || "";
          const country = job.location?.country || "";
          const remoteFlag = job.location?.remote ? " (Remote)" : "";
          const location =
            [city, country].filter(Boolean).join(", ") + remoteFlag;
          const url = job.id
            ? `https://jobs.smartrecruiters.com/${slug}/${job.id}`
            : "";
          if (!title || !url) continue;

          const resolvedLocation = location.trim() || (isIsraeli ? "Israel" : "");
          boardResults.push({
            company: job.company?.name || company,
            position: title.trim(),
            location: resolvedLocation,
            url,
            jobSource: "SmartRecruiters",
            description: `${title} at ${company}${resolvedLocation ? ` in ${resolvedLocation}` : ""} (${job.department?.label || "Engineering"}).`,
            isIsraeliCompany: Boolean(isIsraeli),
          });
        }
      } catch {
        // Silently skip unavailable boards
      }
      return boardResults;
    },
  );
}

export async function discoverFromSecretTelAviv() {
  const results = [];
  const urls = [
    "https://jobs.secrettelaviv.com/jobs/?search_keywords=developer&search_region=tel-aviv",
    "https://jobs.secrettelaviv.com/jobs/?search_keywords=devops",
    "https://jobs.secrettelaviv.com/jobs/?search_keywords=software+engineer",
  ];
  for (const pageUrl of urls) {
    try {
      const res = await fetch(pageUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) continue;
      const html = await res.text();
      const blocks = html
        .split(/<li[^>]*class="[^"]*job_listing[^"]*"[^>]*>/i)
        .slice(1);
      for (const block of blocks) {
        const hrefMatch = block.match(
          /href="(https?:\/\/jobs\.secrettelaviv\.com\/job\/[^"]+)"/i,
        );
        const titleMatch = block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
        const companyMatch = block.match(
          /class="[^"]*company[^"]*"[^>]*>[\s\S]*?<strong[^>]*>([\s\S]*?)<\/strong>/i,
        );
        const locMatch = block.match(
          /class="[^"]*location[^"]*"[^>]*>([\s\S]*?)<\/div>/i,
        );

        const url = hrefMatch?.[1] || "";
        const title = decodeHtmlEntities(
          String(titleMatch?.[1] || "").replace(/<[^>]+>/g, " "),
        );
        const company = decodeHtmlEntities(
          String(companyMatch?.[1] || "").replace(/<[^>]+>/g, " "),
        );
        const location = decodeHtmlEntities(
          String(locMatch?.[1] || "Tel Aviv, Israel").replace(/<[^>]+>/g, " "),
        );
        if (!url || !title || !company) continue;
        results.push({
          company,
          position: title,
          location: location || "Tel Aviv, Israel",
          url,
          jobSource: "Secret Tel Aviv",
          description: `${title} at ${company} in ${location || "Tel Aviv, Israel"} (discovered via Secret Tel Aviv Jobs).`,
          isIsraeliCompany: true,
        });
      }
    } catch {
      // Non-fatal
    }
  }
  return results;
}

export async function discoverFromDrushim() {
  const results = [];
  try {
    const res = await fetch("https://www.drushim.co.il/jobs/cat6/", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const linkMatches = html.matchAll(
      /<a[^>]+href="(\/job\/\d+\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
    );
    const seen = new Set();
    for (const m of linkMatches) {
      const relUrl = m[1];
      const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, " "));
      if (!relUrl || !title || title.length < 4 || seen.has(relUrl)) continue;
      seen.add(relUrl);
      results.push({
        company: "Israeli Tech Company (Drushim)",
        position: title,
        location: "Central Israel",
        url: `https://www.drushim.co.il${relUrl}`,
        jobSource: "Drushim",
        description: `${title} in Israel (discovered via Drushim Hi-Tech).`,
        isIsraeliCompany: true,
      });
      if (results.length >= 40) break;
    }
  } catch {
    // Non-fatal
  }
  return results;
}

export async function scrapeStaticBoards() {
  const [ghJobs, leverJobs, ashbyJobs, srJobs, secretTlvJobs, drushimJobs] =
    await Promise.all([
      discoverFromGreenhouse(),
      discoverFromLever(),
      discoverFromAshby(),
      discoverFromSmartRecruiters(),
      discoverFromSecretTelAviv(),
      discoverFromDrushim(),
    ]);

  console.log(
    `[JobTrack Agent] Static boards — Greenhouse: ${ghJobs.length}, Lever: ${leverJobs.length}, Ashby: ${ashbyJobs.length}, SmartRecruiters: ${srJobs.length}, Secret Tel Aviv: ${secretTlvJobs.length}, Drushim: ${drushimJobs.length}`,
  );

  return [
    ...secretTlvJobs,
    ...drushimJobs,
    ...ghJobs,
    ...leverJobs,
    ...ashbyJobs,
    ...srJobs,
  ];
}

function buildLinkedInQueriesForUser(resumePreferences) {
  const primaryLoc =
    resumePreferences.targetLocations[0] || "Tel Aviv, Israel";
  const israelFocused = isIsraelFocusedPreferences(resumePreferences);
  const secondaryLoc = israelFocused ? "Israel" : primaryLoc;

  const levels =
    resumePreferences.seniorityLevels.length > 0
      ? resumePreferences.seniorityLevels
      : ["junior"];
  const onlyJunior = levels.length === 1 && levels[0] === "junior";
  const prefix = onlyJunior ? "Junior " : "";

  const baseRoles =
    resumePreferences.targetRoles.length > 0
      ? resumePreferences.targetRoles.slice(0, 5)
      : [
          "DevOps Engineer",
          "Full Stack Developer",
          "Backend Engineer",
          "Frontend Engineer",
          "Software Engineer",
        ];

  const queries = [];
  const seen = new Set();
  for (let i = 0; i < baseRoles.length; i++) {
    const role = baseRoles[i];
    const kw = `${prefix}${role}`.trim();
    const loc = i % 2 === 0 ? primaryLoc : secondaryLoc;
    const key = `${kw.toLowerCase()}::${loc.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      queries.push({ keywords: kw, location: loc });
    }
  }
  return queries.slice(0, 6);
}

export async function discoverFromLinkedInForUser(
  resumePreferences,
  queryCache,
) {
  const queries = buildLinkedInQueriesForUser(resumePreferences);
  const results = [];
  let rateLimited = false;

  for (const { keywords, location } of queries) {
    if (rateLimited) break;
    for (const start of ["0", "25"]) {
      const cacheKey = `${keywords.toLowerCase()}::${location.toLowerCase()}::${start}`;
      if (queryCache.has(cacheKey)) {
        results.push(...queryCache.get(cacheKey));
        continue;
      }

      const pageResults = [];
      try {
        const params = new URLSearchParams({
          keywords,
          location,
          f_TPR: "r604800",
          start,
        });
        const res = await fetch(
          `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`,
          {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
              Accept: "text/html,application/xhtml+xml",
            },
            signal: AbortSignal.timeout(15_000),
          },
        );
        if (res.status === 429) {
          rateLimited = true;
          break;
        }
        if (!res.ok) {
          queryCache.set(cacheKey, []);
          continue;
        }

        const html = await res.text();
        const cardBlocks = html.split(/<li[^>]*>/i).slice(1);

        for (const block of cardBlocks) {
          const titleMatch = block.match(
            /base-search-card__title[^>]*>([\s\S]*?)<\/h3>/i,
          );
          const companyMatch = block.match(
            /base-search-card__subtitle[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i,
          );
          const locMatch = block.match(
            /job-search-card__location[^>]*>([\s\S]*?)<\/span>/i,
          );
          const linkMatch = block.match(
            /href="(https:\/\/[a-z.]*linkedin\.com\/jobs\/view\/[^"?]+)/i,
          );

          const title = decodeHtmlEntities(titleMatch?.[1] || "");
          const company = decodeHtmlEntities(companyMatch?.[1] || "");
          const loc = decodeHtmlEntities(locMatch?.[1] || location);
          const url = linkMatch?.[1] || "";

          if (!title || !company || !url) continue;

          pageResults.push({
            company,
            position: title,
            location: loc,
            url,
            jobSource: "LinkedIn",
            description: `${title} at ${company} in ${loc} (discovered via LinkedIn public job search for "${keywords}").`,
            isIsraeliCompany: ISRAEL_LOCATION_RE.test(loc),
          });
        }
      } catch {
        // Non-fatal: LinkedIn may rate-limit cloud runner IPs
      }

      queryCache.set(cacheKey, pageResults);
      results.push(...pageResults);
      if (pageResults.length < 15) break;
    }
  }
  return results;
}

function resolveRemotiveCategories(resumePreferences) {
  const cats = new Set(["software-dev"]);
  const text = [
    resumePreferences.preferredTrack,
    ...(resumePreferences.targetRoles || []),
  ]
    .join(" ")
    .toLowerCase();
  if (/(devops|sre|infra|platform|cloud|auto)/.test(text)) {
    cats.add("devops");
  }
  if (/(qa|test|quality)/.test(text)) cats.add("qa");
  if (/(data|ml|ai|analytics)/.test(text)) cats.add("data");
  if (/(product)/.test(text)) cats.add("product");
  return Array.from(cats);
}

export async function discoverFromRemotiveForUser(
  resumePreferences,
  remotiveCache,
) {
  const categories = resolveRemotiveCategories(resumePreferences);
  const results = [];
  for (const category of categories) {
    if (remotiveCache.has(category)) {
      results.push(...remotiveCache.get(category));
      continue;
    }
    const catResults = [];
    try {
      const data = await fetchJson(
        `https://remotive.com/api/remote-jobs?category=${category}&limit=30`,
        { timeoutMs: 15_000 },
      );
      for (const job of data.jobs || []) {
        const title = job.title || "";
        const location = job.candidate_required_location || "Remote";
        if (!title || !job.url) continue;
        catResults.push({
          company: job.company_name || "Unknown",
          position: title.trim(),
          location: `Remote (${location.trim()})`,
          url: job.url,
          jobSource: "Remotive",
          description: String(job.description || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 2000),
          isIsraeliCompany: ISRAEL_LOCATION_RE.test(location),
        });
      }
    } catch {
      // Non-fatal
    }
    remotiveCache.set(category, catResults);
    results.push(...catResults);
  }
  return results;
}
