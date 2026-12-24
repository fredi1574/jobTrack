#!/usr/bin/env node
/**
 * Zero-dependency 1-page ATS-friendly resume generator.
 *
 * Usage:
 *   node agent/render-resume.mjs --track devops --out agent/resumes/fredi-devops.pdf
 *   node agent/render-resume.mjs --track fullstack --out agent/resumes/fredi-fullstack.pdf
 *   node agent/render-resume.mjs --track devops --override tailored.json --out agent/resumes/company.pdf
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return fallback;
  return args[idx + 1];
}

const track = (getArg("--track", "fullstack") || "fullstack").toLowerCase();
const masterPath = path.resolve(
  process.cwd(),
  getArg("--master", "agent/master-resume.json"),
);
const overridePath = getArg("--override", null);
const outArg = getArg("--out", `agent/resumes/resume-${track}.pdf`);
const outPath = path.resolve(process.cwd(), outArg);

const master = JSON.parse(fs.readFileSync(masterPath, "utf8"));
const override = overridePath
  ? JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), overridePath), "utf8"),
    )
  : {};

const trackConfig =
  master.tracks?.[track] ??
  master.tracks?.fullstack ??
  Object.values(master.tracks || {})[0] ?? {
    headline: "",
    summary: "",
  };
const headline = override.headline || trackConfig.headline || "";
const summary = override.summary || trackConfig.summary || "";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getOrderedSkillGroups(skillsObj, trackName) {
  const groups = [
    {
      key: "devopsAndInfra",
      label: "DevOps & Infrastructure",
      items: skillsObj.devopsAndInfra || [],
    },
    { key: "languages", label: "Languages", items: skillsObj.languages || [] },
    {
      key: "backendAndData",
      label: "Backend & Databases",
      items: skillsObj.backendAndData || [],
    },
    { key: "frontend", label: "Frontend", items: skillsObj.frontend || [] },
  ];

  const orderByTrack = {
    devops: ["devopsAndInfra", "languages", "backendAndData", "frontend"],
    fullstack: ["languages", "frontend", "backendAndData", "devopsAndInfra"],
    backend: ["languages", "backendAndData", "devopsAndInfra", "frontend"],
    frontend: ["frontend", "languages", "backendAndData", "devopsAndInfra"],
  };

  const order = orderByTrack[trackName] || orderByTrack.fullstack;
  return order
    .map((key) => groups.find((g) => g.key === key))
    .filter((g) => g && g.items.length > 0);
}

const baseSkillGroups =
  override.skillGroups || getOrderedSkillGroups(master.skills || {}, track);
const highlightedSkills = Array.isArray(override.highlightedSkills)
  ? override.highlightedSkills
      .map((s) => String(s || "").trim())
      .filter(Boolean)
  : [];
const skillGroups =
  !override.skillGroups && highlightedSkills.length > 0
    ? [
        {
          key: "highlighted",
          label: "Highlighted Skills",
          items: highlightedSkills,
        },
        ...baseSkillGroups,
      ]
    : baseSkillGroups;

function sortByTrackRelevance(bullets, trackName) {
  return [...bullets].sort((a, b) => {
    const aMatch = Array.isArray(a.tags) && a.tags.includes(trackName) ? 1 : 0;
    const bMatch = Array.isArray(b.tags) && b.tags.includes(trackName) ? 1 : 0;
    return bMatch - aMatch;
  });
}

function groupConsecutiveCompanyExperience(experienceList) {
  const groups = [];
  for (const exp of experienceList) {
    const companyKey = String(exp.company || "").trim().toLowerCase();
    const last = groups[groups.length - 1];
    if (last && companyKey && last.companyKey === companyKey) {
      last.roles.push(exp);
    } else {
      groups.push({
        companyKey,
        company: exp.company || "",
        roles: [exp],
      });
    }
  }
  return groups;
}

const experienceHtml = groupConsecutiveCompanyExperience(master.experience || [])
  .map((group) => {
    if (group.roles.length === 1) {
      const exp = group.roles[0];
      const orderedBullets = sortByTrackRelevance(exp.bullets || [], track);
      const items = orderedBullets
        .map((b) => `<li>${escapeHtml(typeof b === "string" ? b : b.text)}</li>`)
        .join("\n          ");
      return `
      <div class="entry">
        <div class="entry-header">
          <div>
            <span class="entry-title">${escapeHtml(exp.title)}</span>
            <span class="sep">—</span>
            <span class="entry-org">${escapeHtml(exp.company)}</span>
          </div>
          <span class="entry-date">${escapeHtml(exp.period)}</span>
        </div>
        <ul>
          ${items}
        </ul>
      </div>`;
    }

    const rolesHtml = group.roles
      .map((exp) => {
        const orderedBullets = sortByTrackRelevance(exp.bullets || [], track);
        const items = orderedBullets
          .map((b) => `<li>${escapeHtml(typeof b === "string" ? b : b.text)}</li>`)
          .join("\n            ");
        return `
        <div class="sub-role">
          <div class="entry-header">
            <span class="entry-title">${escapeHtml(exp.title)}</span>
            <span class="entry-date">${escapeHtml(exp.period)}</span>
          </div>
          <ul>
            ${items}
          </ul>
        </div>`;
      })
      .join("\n");

    return `
      <div class="entry">
        <div class="company-header">${escapeHtml(group.company)}</div>
        ${rolesHtml}
      </div>`;
  })
  .join("\n");

const projectsHtml = (master.projects || [])
  .map((proj) => {
    const orderedBullets = sortByTrackRelevance(proj.bullets || [], track);
    const items = orderedBullets
      .map((b) => `<li>${escapeHtml(typeof b === "string" ? b : b.text)}</li>`)
      .join("\n          ");
    const techList = Array.isArray(proj.tech) ? proj.tech.join(", ") : "";
    return `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${escapeHtml(proj.name)}</span>
          <span class="entry-tech">${escapeHtml(techList)}</span>
        </div>
        <ul>
          ${items}
        </ul>
      </div>`;
  })
  .join("\n");

const educationHtml = (master.education || [])
  .map(
    (edu) => `
      <div class="entry-header">
        <div>
          <span class="entry-title">${escapeHtml(edu.degree)}</span>
          <span class="sep">|</span>
          <span>${escapeHtml(edu.institution)}</span>
        </div>
        <span class="entry-date">${escapeHtml(edu.period)}</span>
      </div>`,
  )
  .join("\n");

function sanitizeHttpUrl(raw) {
  if (!raw) return null;
  try {
    const parsed = new URL(String(raw).trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const contact = master.contact || {};
const contactParts = [];
if (contact.email) {
  contactParts.push(
    `<a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a>`,
  );
}
if (contact.phone) contactParts.push(escapeHtml(contact.phone));
if (contact.location) contactParts.push(escapeHtml(contact.location));
const safeLinkedin = sanitizeHttpUrl(contact.linkedin);
if (safeLinkedin) {
  contactParts.push(`<a href="${escapeHtml(safeLinkedin)}">LinkedIn</a>`);
}
const safeGithub = sanitizeHttpUrl(contact.github);
if (safeGithub) {
  contactParts.push(`<a href="${escapeHtml(safeGithub)}">GitHub</a>`);
}
const contactLineHtml = contactParts.join("\n      &nbsp;|&nbsp;\n      ");
const languagesList = Array.isArray(master.languages)
  ? master.languages.filter(Boolean)
  : [];

const skillsHtml = skillGroups
  .map(
    (g) =>
      `<div class="skill-row"><span class="skill-label">${escapeHtml(g.label)}:</span> ${escapeHtml(g.items.join(", "))}</div>`,
  )
  .join("\n      ");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(contact.fullName || "Candidate")}${headline ? ` — ${escapeHtml(headline)}` : ""}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm 14mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      font-size: 10pt;
      line-height: 1.4;
      color: #111827;
      background: #ffffff;
    }
    header {
      text-align: center;
      border-bottom: 1.5px solid #1e3a8a;
      padding-bottom: 8px;
      margin-bottom: 11px;
    }
    h1 {
      font-size: 20pt;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #0f172a;
    }
    .headline {
      font-size: 10.5pt;
      font-weight: 600;
      color: #1d4ed8;
      margin-top: 2px;
    }
    .contact-line {
      font-size: 9pt;
      color: #374151;
      margin-top: 4px;
    }
    .contact-line a {
      color: #1d4ed8;
      text-decoration: none;
    }
    .contact-line a:hover {
      text-decoration: underline;
    }
    section {
      margin-bottom: 10px;
    }
    h2 {
      font-size: 10.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #1e3a8a;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 2px;
      margin-bottom: 6px;
    }
    .summary {
      font-size: 9.6pt;
      color: #1f2937;
      text-align: left;
    }
    .skill-row {
      font-size: 9.4pt;
      margin-bottom: 2.5px;
      color: #1f2937;
    }
    .skill-label {
      font-weight: 700;
      color: #0f172a;
    }
    .entry {
      margin-bottom: 7px;
    }
    .entry:last-child {
      margin-bottom: 0;
    }
    .entry-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 2.5px;
    }
    .entry-title {
      font-weight: 700;
      color: #0f172a;
    }
    .entry-org {
      font-weight: 600;
      color: #374151;
    }
    .company-header {
      font-weight: 700;
      font-size: 9.8pt;
      color: #0f172a;
      margin-bottom: 3px;
    }
    .sub-role {
      margin-bottom: 5px;
      padding-left: 8px;
      border-left: 2px solid #cbd5e1;
    }
    .sub-role:last-child {
      margin-bottom: 0;
    }
    .sep {
      color: #9ca3af;
      margin: 0 4px;
    }
    .entry-date {
      font-size: 9pt;
      color: #4b5563;
      white-space: nowrap;
      font-weight: 500;
    }
    .entry-tech {
      font-size: 8.6pt;
      color: #4b5563;
      font-style: italic;
      text-align: right;
    }
    ul {
      padding-left: 16px;
      margin-top: 2px;
    }
    li {
      font-size: 9.4pt;
      margin-bottom: 2.5px;
      color: #1f2937;
    }
    .languages {
      font-size: 9.4pt;
      color: #1f2937;
    }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(contact.fullName || "Candidate")}</h1>
    ${headline ? `<div class="headline">${escapeHtml(headline)}</div>` : ""}
    ${contactLineHtml ? `<div class="contact-line">\n      ${contactLineHtml}\n    </div>` : ""}
  </header>

  ${summary ? `<section>\n    <h2>Summary</h2>\n    <p class="summary">${escapeHtml(summary)}</p>\n  </section>` : ""}

  ${skillsHtml ? `<section>\n    <h2>Technical Skills</h2>\n    ${skillsHtml}\n  </section>` : ""}

  ${experienceHtml ? `<section>\n    <h2>Experience</h2>\n    ${experienceHtml}\n  </section>` : ""}

  ${projectsHtml ? `<section>\n    <h2>Projects</h2>\n    ${projectsHtml}\n  </section>` : ""}

  ${educationHtml ? `<section>\n    <h2>Education</h2>\n    ${educationHtml}\n  </section>` : ""}

  ${languagesList.length > 0 ? `<section>\n    <h2>Languages</h2>\n    <div class="languages">${escapeHtml(languagesList.join("  |  "))}</div>\n  </section>` : ""}
</body>
</html>`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const isPdfOutput = /\.pdf$/i.test(outPath);
const htmlPath = isPdfOutput
  ? outPath.replace(/\.pdf$/i, ".html")
  : outPath;

fs.writeFileSync(htmlPath, html, "utf8");

if (!isPdfOutput) {
  console.log(`Generated HTML resume: ${htmlPath}`);
  process.exit(0);
}

// Find headless Chromium/Edge on Windows/macOS/Linux to print clean PDF
const browserCandidates = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

const browserExe = browserCandidates.find((p) => fs.existsSync(p));
if (!browserExe) {
  console.log(
    `Generated HTML resume at ${htmlPath} (no local Chrome/Edge binary found for headless PDF print).`,
  );
  process.exit(0);
}

const fileUrl = pathToFileURL(htmlPath).href;
execFileSync(
  browserExe,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-pdf-header-footer",
    `--print-to-pdf=${outPath}`,
    fileUrl,
  ],
  { stdio: "pipe", timeout: 30_000 },
);

console.log(`Generated PDF resume: ${outPath}`);
console.log(`Generated HTML source: ${htmlPath}`);
