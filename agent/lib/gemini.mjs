import {
  ISRAEL_LOCATION_RE,
  isIsraelFocusedPreferences,
} from "./filters.mjs";
import { RETRYABLE_HTTP_STATUSES } from "./http.mjs";

const SCORE_BATCH_SIZE = 25;

export async function callGemini(body, { apiKey, model }) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const maxRetries = 3;
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) {
        const errText = await res.text();
        const err = new Error(
          `Gemini API error (${res.status}): ${errText.slice(0, 300)}`,
        );
        if (attempt < maxRetries && RETRYABLE_HTTP_STATUSES.has(res.status)) {
          lastError = err;
          const delay = 3_000 * 2 ** attempt;
          console.warn(
            `[JobTrack Agent] Gemini returned HTTP ${res.status} — retrying in ${Math.round(delay / 1000)}s (${attempt + 1}/${maxRetries})...`,
          );
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        err.retryable = false;
        throw err;
      }
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      return parts.map((p) => p.text || "").join("\n").trim();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && err?.retryable !== false) {
        const delay = 3_000 * 2 ** attempt;
        console.warn(
          `[JobTrack Agent] Gemini request failed (${err instanceof Error ? err.message : String(err)}) — retrying in ${Math.round(delay / 1000)}s (${attempt + 1}/${maxRetries})...`,
        );
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function describeSeniorityForPrompt(seniorityLevels) {
  if (!Array.isArray(seniorityLevels) || seniorityLevels.length === 0) {
    return "Junior / Entry-Level (0–2 years experience)";
  }
  const map = {
    intern: "Intern / Student",
    junior: "Junior / Entry-Level (0–2 years)",
    mid: "Mid-Level (2–4 years)",
    senior: "Senior (5+ years)",
    lead: "Lead / Staff / Principal",
  };
  return seniorityLevels.map((l) => map[l] || l).join(", ");
}

function describeWorkModesForPrompt(workModes, israelFocused) {
  if (!Array.isArray(workModes) || workModes.length === 0) {
    return israelFocused
      ? "Remote (Israeli company), Hybrid, or On-site"
      : "Remote, Hybrid, or On-site";
  }
  const map = {
    remote: israelFocused ? "Remote (Israeli company / Israel-based)" : "Remote",
    hybrid: "Hybrid",
    onsite: "On-site",
  };
  return workModes.map((m) => map[m] || m).join(", ");
}

async function runSingleGeminiSearchQuery(prompt, geminiConfig, isIsraeli) {
  try {
    const raw = await callGemini(
      {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
      },
      geminiConfig,
    );

    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (j) =>
          j &&
          typeof j.company === "string" &&
          typeof j.position === "string" &&
          typeof j.url === "string" &&
          /^https?:\/\//i.test(j.url),
      )
      .map((j) => ({
        company: j.company.trim(),
        position: j.position.trim(),
        location: String(j.location || "Israel").trim(),
        url: j.url.trim(),
        jobSource: "Web Search",
        description: String(j.description || "").trim().slice(0, 1800),
        isIsraeliCompany: isIsraeli || ISRAEL_LOCATION_RE.test(j.location || ""),
      }));
  } catch (err) {
    console.warn("Gemini Google Search query failed:", err.message);
    return [];
  }
}

export async function discoverFromGeminiSearchForUser(
  resumePreferences,
  { apiKey, model, forceEnable = false },
) {
  const enabled = resumePreferences.enableGeminiSearch || forceEnable;
  if (!enabled || !apiKey) return [];

  const israelFocused = isIsraelFocusedPreferences(resumePreferences);
  const seniorityDesc = describeSeniorityForPrompt(
    resumePreferences.seniorityLevels,
  );
  const workModesDesc = describeWorkModesForPrompt(
    resumePreferences.workModes,
    israelFocused,
  );
  const rolesDesc =
    resumePreferences.targetRoles.length > 0
      ? resumePreferences.targetRoles.join(", ")
      : "DevOps Engineer, Infrastructure Automation Engineer, Full-Stack Developer, Backend Engineer, Frontend Engineer, Software Engineer";
  const locsDesc =
    resumePreferences.targetLocations.length > 0
      ? resumePreferences.targetLocations.join(", ")
      : "Tel Aviv, Central Israel (Ramat Gan, Herzliya, Petah Tikva, Ra'anana), Remote Israel";

  const jsonSchema = `Return ONLY a raw JSON array (no markdown fences) of up to 10 real, currently open job postings with exact keys:
[
  {
    "company": "string",
    "position": "string",
    "location": "string",
    "url": "https://...",
    "description": "2-3 sentence summary of stack, seniority, and work mode from the posting"
  }
]
Only include postings with real, direct http(s) career/job URLs you actually found via search. Do NOT invent URLs.`;

  const prompts = [
    `Search across Israeli ATS career boards (site:comeet.com/jobs OR site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com) for currently open ${seniorityDesc} roles matching: ${rolesDesc}. Locations: ${locsDesc}. Acceptable work modes: ${workModesDesc}.\n\n${jsonSchema}`,
    `Search across Israeli tech job boards (Secret Tel Aviv, Drushim, GotFriends, AllJobs, LinkedIn Israel) for currently open ${seniorityDesc} roles matching: ${rolesDesc}. Locations: ${locsDesc}. Acceptable work modes: ${workModesDesc}.\n\n${jsonSchema}`,
    `Search for currently open ${seniorityDesc} tech roles directly on Israeli startup and mid-size tech company career pages in ${locsDesc} matching: ${rolesDesc}. Acceptable work modes: ${workModesDesc}.\n\n${jsonSchema}`,
  ];

  const batches = await Promise.all(
    prompts.map((p) =>
      runSingleGeminiSearchQuery(p, { apiKey, model }, israelFocused),
    ),
  );
  return batches.flat();
}

async function scoreBatchWithGemini(
  batch,
  masterResume,
  resumePreferences,
  forcedTrack,
  geminiConfig,
) {
  const candidateName = masterResume.contact?.fullName || "the candidate";
  const israelFocused = isIsraelFocusedPreferences(resumePreferences);

  const prefLines = [];
  if (forcedTrack) {
    prefLines.push(
      `- User prefers the "${forcedTrack}" resume track (favor roles aligned with "${forcedTrack}").`,
    );
  }
  prefLines.push(
    `- Target seniority levels: ${describeSeniorityForPrompt(resumePreferences.seniorityLevels)}.`,
  );
  prefLines.push(
    `- Target work modes: ${describeWorkModesForPrompt(resumePreferences.workModes, israelFocused)}.`,
  );
  if (resumePreferences.targetLocations.length > 0) {
    prefLines.push(
      `- Target locations (ordered by preference, prioritize "${resumePreferences.targetLocations[0]}"): ${resumePreferences.targetLocations.join(", ")}.`,
    );
  }
  if (israelFocused) {
    prefLines.push(
      `- For remote roles, strongly prefer Israeli companies or Israel-based remote roles; penalize non-Israel global/US/EU-only remote roles.`,
    );
  }
  if (resumePreferences.highlightedSkills.length > 0) {
    prefLines.push(
      `- Highlighted / emphasized skills to prioritize where relevant: ${resumePreferences.highlightedSkills.join(", ")}.`,
    );
  }
  if (resumePreferences.tailoringNote) {
    prefLines.push(
      `- Custom user tailoring instructions: ${resumePreferences.tailoringNote}`,
    );
  }
  const userPrefsSection =
    prefLines.length > 0
      ? `\nUSER SEARCH & RESUME PREFERENCES:\n${prefLines.join("\n")}\n`
      : "";

  const prompt = `You are a career assistant evaluating job postings for ${candidateName}.

VERIFIED CANDIDATE RESUME (STRICT TRUTH — NEVER FABRICATE SKILLS, TITLES, OR METRICS):
${JSON.stringify(
  {
    skills: masterResume.skills,
    experience: masterResume.experience,
    projects: masterResume.projects,
    education: masterResume.education,
  },
  null,
  2,
)}
${userPrefsSection}
CANDIDATE JOB POSTINGS:
${JSON.stringify(
  batch.map((c, idx) => ({
    index: idx,
    company: c.company,
    position: c.position,
    location: c.location,
    url: c.url,
    description: (c.description || "").slice(0, 1800),
  })),
  null,
  2,
)}

For each posting, evaluate fit strictly based on ${candidateName}'s verified background, target seniority levels, work modes, and location preferences above.
EXPERIENCE-YEARS RULE (STRICT):
- Compare the posting's required years of experience against ${candidateName}'s actual professional experience in the resume above AND the target seniority levels.
- If the posting requires significantly more years of experience than ${candidateName} has or than the target seniority allows (for example, 4+ or 5+ years of experience for a junior/early-mid candidate), you MUST cap "fitScore" at 40 or below and explicitly mention the experience-years mismatch in "whyFit".
Return a JSON array of objects with:
- "index": number (matching input index)
- "fitScore": integer 0-100 (penalize heavily if years of experience, seniority, work mode, location, or stack clearly mismatches the resume/preferences)
- "track": one of "devops", "fullstack", "backend", "frontend"
- "whyFit": concise 1-2 sentence explanation of why this matches (or doesn't)
- "tailoredSummary": a tailored 2-3 sentence resume Summary strictly using ONLY verified facts from the resume above, highlighting the skills that match this specific role.`;

  const raw = await callGemini(
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
      },
    },
    geminiConfig,
  );

  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter(
      (item) =>
        typeof item.index === "number" &&
        batch[item.index] &&
        Number.isFinite(Number(item.fitScore)),
    )
    .map((item) => ({
      ...batch[item.index],
      fitScore: Math.max(0, Math.min(100, Math.round(Number(item.fitScore)))),
      track:
        forcedTrack ||
        (["devops", "fullstack", "backend", "frontend"].includes(item.track)
          ? item.track
          : "fullstack"),
      whyFit: String(item.whyFit || ""),
      tailoredSummary:
        resumePreferences.aiSummaryTailoring &&
        typeof item.tailoredSummary === "string" &&
        item.tailoredSummary.trim()
          ? item.tailoredSummary.trim()
          : null,
    }));
}

export async function scoreAndTailorCandidates(
  candidates,
  masterResume,
  minFitScore,
  resumePreferences,
  { apiKey, model, maxJobs },
) {
  if (candidates.length === 0) return { matches: [], allScored: [] };
  const forcedTrack =
    resumePreferences.preferredTrack &&
    resumePreferences.preferredTrack !== "auto"
      ? resumePreferences.preferredTrack
      : null;

  if (!apiKey) {
    const fallback = candidates.slice(0, maxJobs).map((c) => ({
      ...c,
      fitScore: 75,
      track:
        forcedTrack ||
        (/\b(devops|infra|sre|platform|automation)\b/i.test(c.position)
          ? "devops"
          : "fullstack"),
      whyFit: "Matched target keywords and location criteria.",
      tailoredSummary: null,
    }));
    return { matches: fallback, allScored: fallback };
  }

  const allScored = [];
  const batchErrors = [];
  for (let offset = 0; offset < candidates.length; offset += SCORE_BATCH_SIZE) {
    const batch = candidates.slice(offset, offset + SCORE_BATCH_SIZE);
    try {
      const scoredBatch = await scoreBatchWithGemini(
        batch,
        masterResume,
        resumePreferences,
        forcedTrack,
        { apiKey, model },
      );
      allScored.push(...scoredBatch);
    } catch (err) {
      batchErrors.push(err);
      console.warn(
        `[JobTrack Agent] Gemini scoring batch ${offset / SCORE_BATCH_SIZE + 1} failed:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  if (allScored.length === 0 && batchErrors.length > 0) {
    throw batchErrors[batchErrors.length - 1];
  }

  const matches = allScored
    .filter((item) => item.fitScore >= minFitScore)
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, maxJobs);

  return { matches, allScored };
}
