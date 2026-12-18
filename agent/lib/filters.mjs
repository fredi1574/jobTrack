export const MAX_SCORE_CANDIDATES = 75;

export const INCLUDE_ROLE_RE =
  /\b(devops|dev\s*ops|infrastructure|infra|sre|site\s*reliability|platform|automation|full[\s-]?stack|fullstack|frontend|front[\s-]?end|backend|back[\s-]?end|software\s+engineer|software\s+developer|web\s+developer|react|next\.?js|node\.?js|python)\b/i;

export const BASE_NOISE_EXCLUDE_RE =
  /\b(unpaid|sales|marketing|recruiter|hr|finance|account\s+executive|customer\s+success|security\s+clearance)\b/i;

export const INCLUDE_LOCATION_RE =
  /\b(israel|tel[\s-]?aviv|ramat[\s-]?gan|herzliya|petah[\s-]?tikva|ra'?anana|kfar[\s-]?saba|netanya|hod[\s-]?hasharon|givatayim|holon|rishon|rehovot|modiin|central\s+israel|israel\s+center|sharon|remote)\b/i;

export const ISRAEL_LOCATION_RE =
  /\b(israel|tel[\s-]?aviv|ramat[\s-]?gan|herzliya|petah[\s-]?tikva|ra'?anana|kfar[\s-]?saba|netanya|hod[\s-]?hasharon|givatayim|holon|rishon|rehovot|modiin|haifa|jerusalem|beer[\s-]?sheva|yokneam|caesarea|bnei[\s-]?brak|bat[\s-]?yam|central\s+israel|israel\s+center|sharon)\b/i;

export const NON_ISRAEL_REGION_RE =
  /\b(us|usa|u\.s\.|united\s+states|canada|americas|north\s+america|latam|apac|uk\s+only|united\s+kingdom|germany|france|spain|poland|india|australia|brazil|mexico|singapore|japan)\b/i;

export const VALID_SENIORITY_LEVELS = ["intern", "junior", "mid", "senior", "lead"];
export const VALID_WORK_MODES = ["remote", "hybrid", "onsite"];

export const DEFAULT_RESUME_PREFERENCES = {
  preferredTrack: "auto",
  aiSummaryTailoring: true,
  customHeadline: null,
  highlightedSkills: [],
  tailoringNote: null,
  targetRoles: [],
  excludeRoles: [],
  targetLocations: [],
  seniorityLevels: [],
  workModes: [],
  enableGeminiSearch: false,
  notifyOnEmpty: false,
};

function cleanStringList(raw, maxItems = 20) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s) => String(s || "").trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

export function normalizeResumePreferences(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_RESUME_PREFERENCES,
      highlightedSkills: [],
      targetRoles: [],
      excludeRoles: [],
      targetLocations: [],
      seniorityLevels: [],
      workModes: [],
    };
  }
  const validTracks = ["auto", "devops", "fullstack", "backend", "frontend"];
  const preferredTrack = validTracks.includes(raw.preferredTrack)
    ? raw.preferredTrack
    : "auto";
  const aiSummaryTailoring =
    typeof raw.aiSummaryTailoring === "boolean" ? raw.aiSummaryTailoring : true;
  const customHeadline =
    typeof raw.customHeadline === "string" && raw.customHeadline.trim()
      ? raw.customHeadline.trim().slice(0, 120)
      : null;
  const highlightedSkills = cleanStringList(raw.highlightedSkills, 15);
  const tailoringNote =
    typeof raw.tailoringNote === "string" && raw.tailoringNote.trim()
      ? raw.tailoringNote.trim().slice(0, 400)
      : null;
  const targetRoles = cleanStringList(raw.targetRoles, 20);
  const excludeRoles = cleanStringList(raw.excludeRoles, 20);
  const targetLocations = cleanStringList(raw.targetLocations, 20);
  const seniorityLevels = Array.isArray(raw.seniorityLevels)
    ? Array.from(
        new Set(
          raw.seniorityLevels.filter((l) => VALID_SENIORITY_LEVELS.includes(l)),
        ),
      )
    : [];
  const workModes = Array.isArray(raw.workModes)
    ? Array.from(
        new Set(raw.workModes.filter((m) => VALID_WORK_MODES.includes(m))),
      )
    : [];
  const enableGeminiSearch =
    typeof raw.enableGeminiSearch === "boolean" ? raw.enableGeminiSearch : false;
  const notifyOnEmpty =
    typeof raw.notifyOnEmpty === "boolean" ? raw.notifyOnEmpty : false;

  return {
    preferredTrack,
    aiSummaryTailoring,
    customHeadline,
    highlightedSkills,
    tailoringNote,
    targetRoles,
    excludeRoles,
    targetLocations,
    seniorityLevels,
    workModes,
    enableGeminiSearch,
    notifyOnEmpty,
  };
}

export function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildKeywordRegex(keywords) {
  const parts = keywords
    .map((k) => k.trim())
    .filter(Boolean)
    .map((k) => {
      const esc = escapeRegExp(k);
      const startBoundary = /^\w/.test(k) ? "(?<!\\w)" : "";
      const endBoundary = /\w$/.test(k) ? "(?!\\w)" : "";
      return `${startBoundary}${esc}${endBoundary}`;
    });
  if (parts.length === 0) return null;
  return new RegExp(`(${parts.join("|")})`, "i");
}

export function buildSeniorityExcludeRegex(seniorityLevels) {
  const levels =
    Array.isArray(seniorityLevels) && seniorityLevels.length > 0
      ? new Set(seniorityLevels)
      : new Set(["junior"]);
  const parts = [];
  if (!levels.has("intern")) {
    parts.push("intern", "internship", "student");
  }
  if (!levels.has("senior") && !levels.has("lead")) {
    parts.push(
      "senior",
      "sr\\.?",
      "staff",
      "principal",
      "lead",
      "manager",
      "director",
      "vp",
      "head\\s+of",
      "architect",
    );
  } else if (!levels.has("lead")) {
    parts.push("staff", "principal", "director", "vp", "head\\s+of", "manager");
  }
  if (parts.length === 0) return null;
  return new RegExp(`\\b(${parts.join("|")})\\b`, "i");
}

export function isIsraelFocusedPreferences(resumePreferences) {
  const locs = resumePreferences.targetLocations || [];
  if (locs.length === 0) return true;
  const joined = locs.join(" ");
  const wantsGlobal = /\b(global|worldwide|anywhere|emea|europe|us|usa|americas)\b/i.test(
    joined,
  );
  return ISRAEL_LOCATION_RE.test(joined) && !wantsGlobal;
}

export function isEligibleLocation(location) {
  if (!INCLUDE_LOCATION_RE.test(location)) return false;
  if (
    /\bremote\b/i.test(location) &&
    NON_ISRAEL_REGION_RE.test(location) &&
    !/\b(israel|emea|global|worldwide|anywhere)\b/i.test(location)
  ) {
    return false;
  }
  return true;
}

export function matchesLocationAndWorkMode(job, resumePreferences, customLocRe) {
  const location = String(job.location || "");
  const title = String(job.position || "");
  const descHead = String(job.description || "").slice(0, 600);
  const combined = `${location} ${title}`;

  const modes =
    Array.isArray(resumePreferences.workModes) &&
    resumePreferences.workModes.length > 0
      ? new Set(resumePreferences.workModes)
      : new Set(["remote", "hybrid", "onsite"]);

  const combinedWithDesc = `${combined} ${descHead}`;
  const isRemote = /\bremote\b/i.test(combinedWithDesc);
  const isHybrid = /\bhybrid\b/i.test(combinedWithDesc);
  const isExplicitOnsite = /\b(on[\s-]?site|in[\s-]?office)\b/i.test(
    combinedWithDesc,
  );

  if (modes.size === 1 && modes.has("remote")) {
    if (!isRemote) return false;
  }

  if (!modes.has("remote") && isRemote && !isHybrid && !isExplicitOnsite) {
    return false;
  }

  if (!modes.has("hybrid") && isHybrid && !isRemote) {
    return false;
  }

  if (!modes.has("onsite") && isExplicitOnsite && !isHybrid && !isRemote) {
    return false;
  }

  const israelFocused = isIsraelFocusedPreferences(resumePreferences);

  if (isRemote) {
    if (
      israelFocused &&
      NON_ISRAEL_REGION_RE.test(location) &&
      !ISRAEL_LOCATION_RE.test(location)
    ) {
      return false;
    }
    if (israelFocused) {
      const mentionsIsrael =
        ISRAEL_LOCATION_RE.test(location) || ISRAEL_LOCATION_RE.test(descHead);
      if (mentionsIsrael || job.isIsraeliCompany) {
        return true;
      }
      return false;
    }
  }

  if (customLocRe) {
    if (customLocRe.test(location)) return true;
    if (
      israelFocused &&
      /\b(israel|central\s+israel|israel\s+center)\b/i.test(location)
    ) {
      return true;
    }
    if (
      !israelFocused &&
      isRemote &&
      modes.has("remote") &&
      /\b(global|worldwide|anywhere)\b/i.test(location)
    ) {
      return true;
    }
    return false;
  }

  return isEligibleLocation(location);
}

export function getMaxRequiredYearsForSeniority(seniorityLevels) {
  const levels =
    Array.isArray(seniorityLevels) && seniorityLevels.length > 0
      ? new Set(seniorityLevels)
      : new Set(["junior"]);
  if (levels.has("senior") || levels.has("lead")) {
    return null;
  }
  if (levels.has("mid")) {
    return 4;
  }
  return 3;
}

const EXPERIENCE_YEARS_PATTERNS = [
  /(?:at\s+least|minimum(?:\s+of)?|min\.?)\s+(\d{1,2})\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[\w/,-]+\s+){0,5}(?:experience|exp\b|hands[\s-]on|production|industry|commercial|professional|working)/gi,
  /(\d{1,2})\s*(?:\+|plus)\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[\w/,-]+\s+){0,5}(?:experience|exp\b|hands[\s-]on|production|industry|commercial|professional|working)/gi,
  /(\d{1,2})\s*(?:-|–|—|\bto\b)\s*\d{1,2}\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[\w/,-]+\s+){0,5}(?:experience|exp\b|hands[\s-]on|production|industry|commercial|professional|working)/gi,
];

export function exceedsSeniorityYearsRequirement(description, seniorityLevels) {
  const maxYears = getMaxRequiredYearsForSeniority(seniorityLevels);
  if (maxYears === null || !description) return false;
  const text = String(description);
  for (const pattern of EXPERIENCE_YEARS_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const years = Number(match[1]);
      if (Number.isFinite(years) && years > maxYears && years <= 15) {
        return true;
      }
    }
  }
  return false;
}

export function filterJobsForUser(rawJobs, resumePreferences) {
  const includeRoleRe =
    buildKeywordRegex(resumePreferences.targetRoles) || INCLUDE_ROLE_RE;
  const userExcludeRe = buildKeywordRegex(resumePreferences.excludeRoles);
  const seniorityExcludeRe = buildSeniorityExcludeRegex(
    resumePreferences.seniorityLevels,
  );
  const customLocRe = buildKeywordRegex(resumePreferences.targetLocations);

  return rawJobs.filter((job) => {
    const title = job.position || "";
    if (!includeRoleRe.test(title)) return false;
    if (seniorityExcludeRe && seniorityExcludeRe.test(title)) return false;
    if (
      exceedsSeniorityYearsRequirement(
        job.description,
        resumePreferences.seniorityLevels,
      )
    ) {
      return false;
    }
    if (userExcludeRe && userExcludeRe.test(title)) return false;
    const userExplicitlyTargetsNoise = (resumePreferences.targetRoles || []).some(
      (role) => BASE_NOISE_EXCLUDE_RE.test(role),
    );
    if (!userExplicitlyTargetsNoise && BASE_NOISE_EXCLUDE_RE.test(title)) {
      return false;
    }
    return matchesLocationAndWorkMode(job, resumePreferences, customLocRe);
  });
}

export function prioritizeAndBalanceCandidates(
  candidates,
  resumePreferences,
  maxCandidates = MAX_SCORE_CANDIDATES,
) {
  const primaryLoc = (resumePreferences.targetLocations[0] || "Tel Aviv").trim();
  const primaryLocRe = primaryLoc
    ? new RegExp(escapeRegExp(primaryLoc), "i")
    : null;
  const exactRoleRe = buildKeywordRegex(resumePreferences.targetRoles);

  const scorePriority = (job) => {
    let score = 0;
    if (primaryLocRe && primaryLocRe.test(job.location || "")) score += 4;
    if (exactRoleRe && exactRoleRe.test(job.position || "")) score += 3;
    if (job.jobSource === "Web Search" || job.jobSource === "LinkedIn")
      score += 2;
    if (job.isIsraeliCompany) score += 1;
    return score;
  };

  const bySource = new Map();
  for (const job of candidates) {
    const src = job.jobSource || "Other";
    if (!bySource.has(src)) bySource.set(src, []);
    bySource.get(src).push(job);
  }
  for (const list of bySource.values()) {
    list.sort((a, b) => scorePriority(b) - scorePriority(a));
  }

  const buckets = Array.from(bySource.values());
  const balanced = [];
  let added = true;
  let round = 0;
  while (added && balanced.length < maxCandidates) {
    added = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        balanced.push(bucket[round]);
        added = true;
        if (balanced.length >= maxCandidates) break;
      }
    }
    round += 1;
  }
  return balanced;
}
