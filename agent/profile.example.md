# JobTrack Agent Profile & API Guide (Example)

Copy this file to `agent/profile.md` (gitignored) and customize it with your own job-search criteria.
Verified resume facts live in `agent/master-resume.json` (also gitignored) or in JobTrack `/settings`.

---

## 1. Candidate Profile & Search Criteria

- **Candidate:** Your Name (`you@example.com`)
- **Experience Level:** Junior & Mid-Level (0–4 years)
- **Primary Target Tracks:**
  1. **DevOps / Infrastructure Automation Engineer** (Python, Bash, CI/CD, Docker)
  2. **Full-Stack Software Engineer** (TypeScript, React, Next.js, Node.js, PostgreSQL)
- **Secondary Target Tracks:**
  3. **Backend Software Engineer**
  4. **Frontend Software Engineer**
- **Locations & Work Models:**
  - Configure target locations and work modes (`remote`, `hybrid`, `onsite`) in JobTrack **`/settings`** or via Telegram **`/filters`**.
- **Exclusions / Deal-Breakers:**
  - Skip unpaid roles, intern-only positions, and senior/staff/lead roles requiring 5+ years of experience.

---

## 2. Resume Tailoring Guardrails

1. **Never fabricate** companies, titles, dates, metrics, or tools not present in your master resume.
2. Tailor by choosing the best-matching track (`devops`, `fullstack`, `backend`, or `frontend`), reordering verified skills, and prioritizing relevant verified bullets.
3. Generate a single-page ATS-friendly PDF via:
   ```bash
   node agent/render-resume.mjs --track devops --out "agent/resumes/2026-12-18_company_role.pdf"
   ```

---

## 3. JobTrack Agent API Workflow

Environment variables (`.env.local` or `.env` locally, or GitHub/Vercel Secrets in production):

- `JOBTRACK_API_KEY` — Personal API key created in `/settings`
- `JOBTRACK_AGENT_USER_ID` — `<your-user-id>`
- `JOBTRACK_BASE_URL` — `http://localhost:3000` (local) or your deployed Vercel URL
