export interface AgentMatchMeta {
  score: number;
  track: string | null;
}

const MATCH_SCORE_RE =
  /\[Agent Match Score:\s*(\d{1,3})\/100(?:\s*\|\s*Track:\s*([A-Za-z0-9_-]+))?\]/i;

export function parseAgentMatchMeta(
  notes: string | null | undefined,
): AgentMatchMeta | null {
  if (!notes) return null;
  const match = MATCH_SCORE_RE.exec(notes);
  if (!match) return null;
  const score = Number(match[1]);
  if (!Number.isFinite(score) || score < 0 || score > 100) return null;
  return {
    score,
    track: match[2] ? match[2].toUpperCase() : null,
  };
}

export function getMatchScoreBadgeClass(score: number): string {
  if (score >= 85) {
    return "bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300";
  }
  if (score >= 70) {
    return "bg-sky-500/12 text-sky-700 ring-1 ring-inset ring-sky-500/25 dark:text-sky-300";
  }
  return "bg-amber-500/12 text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:text-amber-300";
}

export function getMatchScoreCellStyle(score: number): {
  cellClass: string;
  barClass: string;
  trackClass: string;
} {
  if (score >= 85) {
    return {
      cellClass:
        "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
      barClass: "bg-emerald-500 dark:bg-emerald-400",
      trackClass: "bg-emerald-500/20",
    };
  }
  if (score >= 70) {
    return {
      cellClass:
        "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
      barClass: "bg-sky-500 dark:bg-sky-400",
      trackClass: "bg-sky-500/20",
    };
  }
  return {
    cellClass:
      "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    barClass: "bg-amber-500 dark:bg-amber-400",
    trackClass: "bg-amber-500/20",
  };
}

const AVATAR_PALETTES = [
  "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
  "bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-violet-500/12 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  "bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  "bg-teal-500/12 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300",
];

export function getCompanyAvatar(company: string): {
  initials: string;
  className: string;
} {
  const clean = company.trim();
  const words = clean.split(/[\s.-]+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase() || "?";

  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }

  return {
    initials,
    className: AVATAR_PALETTES[hash % AVATAR_PALETTES.length],
  };
}

const ATS_AND_BOARD_HOSTS = [
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "smartrecruiters.com",
  "comeet.com",
  "linkedin.com",
  "drushim.co.il",
  "secrettelaviv.com",
  "remotive.com",
  "workday.com",
  "myworkdayjobs.com",
  "icims.com",
  "bamboohr.com",
  "recruitee.com",
  "breezy.hr",
  "workable.com",
  "glassdoor.com",
  "indeed.com",
  "alljobs.co.il",
  "gotfriends.co.il",
  "wellfound.com",
  "angel.co",
];

const COMPANY_DOMAIN_OVERRIDES: Record<string, string> = {
  "check point": "checkpoint.com",
  "palo alto networks": "paloaltonetworks.com",
  "monday.com": "monday.com",
  "logz.io": "logz.io",
  "own company": "owndata.com",
  "papaya global": "papayaglobal.com",
  "cato networks": "catonetworks.com",
  "next insurance": "nextinsurance.com",
  "vast data": "vastdata.com",
  "natural intelligence": "naturalintelligence.com",
  "salt security": "salt.security",
  "orca security": "orca.security",
  "bright data": "brightdata.com",
  "perimeter 81": "perimeter81.com",
  "transmit security": "transmitsecurity.com",
  "descartes labs": "descarteslabs.com",
};

export function resolveCompanyDomain(
  company: string,
  jobUrl?: string | null,
): string | null {
  if (jobUrl) {
    try {
      const hostname = new URL(jobUrl).hostname.toLowerCase().replace(/^www\./, "");
      const isAts = ATS_AND_BOARD_HOSTS.some(
        (h) => hostname === h || hostname.endsWith(`.${h}`),
      );
      if (hostname && !isAts) {
        const parts = hostname.split(".");
        if (parts.length >= 2) {
          return parts.slice(-2).join(".");
        }
      }
    } catch {
      // Fall back to company name inference
    }
  }

  const normalized = company.trim().toLowerCase();
  if (!normalized) return null;

  if (COMPANY_DOMAIN_OVERRIDES[normalized]) {
    return COMPANY_DOMAIN_OVERRIDES[normalized];
  }

  // If the company name already looks like a domain (e.g. "Monday.com", "Logz.io")
  if (/^[a-z0-9-]+\.[a-z]{2,}$/i.test(normalized)) {
    return normalized;
  }

  const slug = normalized
    .replace(/\b(inc|ltd|llc|corp|corporation|technologies|tech)\b/g, "")
    .replace(/[^a-z0-9]+/g, "")
    .trim();

  return slug ? `${slug}.com` : null;
}

export function getCompanyLogoUrl(
  company: string,
  jobUrl?: string | null,
): string | null {
  const domain = resolveCompanyDomain(company, jobUrl);
  if (!domain) return null;

  const logoDevToken = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN?.trim();
  if (logoDevToken) {
    return `https://img.logo.dev/${encodeURIComponent(domain)}?token=${encodeURIComponent(logoDevToken)}&size=64`;
  }

  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}
