# JobTrack Agent Profile & API Guide

This profile defines **Fredi Bulshtein's** job-search criteria, resume-tailoring guardrails, and JobTrack API workflow.
Verified resume facts live in [`agent/master-resume.json`](./master-resume.json).

---

## 1. Candidate Profile & Search Criteria

- **Candidate:** Fredi Bulshtein (`Fredi1574@gmail.com`)
- **Experience Level:** Junior & Mid-Level (0–4 years)
  - Includes ~1 year at **E&A Financial Systems** (2025 – Present), including **3+ months in a DevOps role**.
- **Primary Target Tracks (Highest Priority):**
  1. **DevOps / Infrastructure Automation Engineer** (Python, Bash, PowerShell, CI/CD, Docker, Server Admin, High-Availability Systems)
  2. **Full-Stack Software Engineer** (TypeScript, React, Next.js, Node.js, PostgreSQL, Prisma ORM, REST APIs)
- **Secondary Target Tracks:** 3. **Backend Software Engineer** (Node.js, Express, Python, PostgreSQL, REST APIs) 4. **Frontend Software Engineer** (React.js, Next.js, TypeScript, Tailwind CSS)
- **Locations & Work Models:**
  - **Central Israel with emphasis on Tel-Aviv** (Tel Aviv, Ramat Gan, Herzliya, Petah Tikva, Ra'anana, Kfar Saba, Hod HaSharon, Givatayim, Holon, Rishon LeZion, Rehovot, Netanya, Sharon).
  - **Work Modes:** **Remote (Israeli company only)**, **Hybrid**, or **On-site** are all acceptable.
- **Discovery Sources:** Broadened Israel-wide search via expanded Israeli ATS boards (Greenhouse, Lever, Ashby, SmartRecruiters), dynamic LinkedIn Israel search, multi-query Gemini Web Search grounding (Comeet, Israeli boards & startup career pages), and direct Israeli job boards (Secret Tel Aviv, Drushim).
- **Salary Filter:** No strict minimum salary filter (most Israeli postings do not publish salary; do not skip postings without salary).
- **Exclusions / Deal-Breakers:**
  - Skip unpaid roles, student/intern-only positions, non-tech IT helpdesk roles, and security-clearance-only roles.
  - Skip Senior/Staff/Principal/Lead/Manager roles requiring 5+ years of experience.
  - Skip non-Israeli global/US/EU-only remote roles.
- **Manual Editing:** Update anytime in JobTrack **`/settings`** (Job Search Criteria) or via Telegram **`/filters`**.

---

## 2. Resume Tailoring Guardrails (Strict)

When generating a tailored resume for a matched job posting:

1. **Never fabricate** companies, titles, dates, metrics, or tools not present in `agent/master-resume.json`.
2. **Keep Docker scoped honestly** (foundational/working familiarity — do not claim expert Kubernetes/multi-cloud production ownership).
3. **Tailor by:**
   - Choosing the best-matching track (`devops`, `fullstack`, `backend`, or `frontend`) for the headline and summary.
   - Reordering skill categories and keywords so the job's required technologies appear first.
   - Ordering verified bullets and projects to emphasize the closest match to the posting.
4. **Output format:** Single-page, ATS-friendly PDF saved in `agent/resumes/YYYY-MM-DD_<company>_<role>.pdf` via:
   ```powershell
   node agent/render-resume.mjs --track devops --out "agent/resumes/2026-12-11_company_role.pdf"
   ```
   _(Or pass `--override path/to/tailored.json` with a tailored summary/skill order derived strictly from `master-resume.json`.)_

---

## 3. JobTrack Agent API Workflow

Environment variables (`.env` locally, or Vercel env vars when deployed):

- `JOBTRACK_API_KEY` — Bearer token
- `JOBTRACK_AGENT_USER_ID` — `cmfmvmqb70000jo04svvif6ii`
- `JOBTRACK_BASE_URL` — `http://localhost:3000` (local) or your deployed Vercel URL

Header required on all `/api/v1/*` requests:

```
Authorization: Bearer <JOBTRACK_API_KEY>
```

### Standard Agent Run Steps

1. **Fetch existing applications** (`GET /api/v1/applications?limit=200`) to avoid duplicates.
2. **Search for new postings** matching the criteria in Section 1.
3. For each strong match:
   - **Generate a tailored 1-page PDF** into `agent/resumes/`.
   - **Log the job** via `POST /api/v1/applications` with `"status": "To Apply"`, `"skipIfDuplicate": true`, and include the generated resume file path + why-it-fits summary in `notes`.
   - If a recruiter contact is listed, log them via `POST /api/v1/contacts`.
4. **Send one summary phone notification** via `POST /api/v1/notify` with the count of new `"To Apply"` jobs and link to JobTrack.
5. **After submitting an application**, update it via `PATCH /api/v1/applications/<id>` with `"status": "Applied"` and `"appendNote"`.
