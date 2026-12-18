# 📋 JobTrack

**JobTrack** is a full-stack job application tracker and autonomous AI job-discovery platform built with Next.js 15, PostgreSQL (Neon + Prisma), NextAuth.js, Tailwind CSS v4, and Google Gemini.

> 🔗 [Live Site](https://job-track-five.vercel.app)  
> 📂 [Repository](https://github.com/fredi1574/jobTrack)

---

## ✨ Features

- **Application Tracking (Table & Kanban Views)** — Add, edit, pin, filter, sort, and drag-and-drop applications across pipeline stages (`To Apply`, `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`).
- **Schedule & Follow-Up Alerts** — Built-in schedule drawer tracking upcoming interviews and stale applications (>7 days without status changes).
- **Analytics & Funnel Statistics** — Interactive date-range and status-filtered charts, response/interview/offer rates, salary averages, and top companies/positions/locations/sources breakdowns.
- **Contacts Directory** — Manage recruiters and hiring managers alongside your applications.
- **CSV Import & Export** — Bulk import applications from spreadsheets and export UTF-8 CSV backups with formula-injection protection.
- **Autonomous AI Job Discovery & Resume Tailoring Agent** — Multi-user GitHub Actions runner (`agent/discover-jobs.mjs`) that scrapes Greenhouse, Lever, Ashby, SmartRecruiters, Secret Tel Aviv, Drushim, LinkedIn, Remotive, and optional Gemini Web Search, scores roles against your master resume, renders tailored 1-page ATS-friendly PDFs (`agent/render-resume.mjs`), and uploads them to Vercel Blob.
- **BYOK Gemini & PDF Resume Parser** — Users bring their own Google AI Studio key (encrypted at rest with AES-256-GCM) and upload a PDF resume to auto-extract structured JSON.
- **Interactive Telegram Bot** — Receive instant job alerts with `Mark Applied`, `Save for Later`, and `Skip` inline buttons, and manage preferences via `/search`, `/filters`, `/resume`, `/minscore`, and `/id`.
- **Personal REST API (`/api/v1/*`)** — Scoped Bearer API keys for CLI tools and external automations.

---

## 🧰 Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | Next.js 15 (App Router), React 19, Tailwind CSS v4, Radix UI, Recharts, Lucide |
| **Backend** | Next.js Server Actions & Route Handlers, Zod, NextAuth.js |
| **Database & Storage** | Neon PostgreSQL, Prisma ORM, Vercel Blob |
| **AI & Automation** | Google Gemini API, GitHub Actions, Telegram Bot API |
| **Testing & Quality** | Vitest, Playwright, TypeScript, ESLint, GitHub Actions CI |

---

## 🚀 Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**  
   Copy `.env.example` to `.env.local` and fill in your database, NextAuth, and optional Telegram/Vercel Blob/GitHub Actions values.

3. **Run Prisma migrations & start the dev server**
   ```bash
   npx prisma migrate dev
   npm run dev
   ```

---

## 🧪 Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js dev server with Turbopack |
| `npm run build` | Generate Prisma client, run migrations on Vercel production (`VERCEL_ENV=production`), and build Next.js |
| `npm run db:migrate:deploy` | Manually apply pending Prisma migrations to the configured database |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the codebase |
| `npm test` | Run Vitest unit test suite |
| `npm run test:e2e` | Run Playwright end-to-end smoke tests |
| `node agent/discover-jobs.mjs --dry-run` | Run the job discovery agent locally without writing to JobTrack |

---

## 🔐 GitHub Actions Secrets

To run the scheduled discovery (`daily-job-agent.yml`) and auto-apply (`auto-apply.yml`) workflows, configure these repository secrets:

| Secret | Workflow(s) | Purpose |
|--------|-------------|---------|
| `JOBTRACK_BASE_URL` | `daily-job-agent`, `auto-apply` | Public URL of your deployed JobTrack instance |
| `JOBTRACK_RUNNER_SECRET` | `daily-job-agent`, `auto-apply` | Shared bearer token matching Vercel's `JOBTRACK_RUNNER_SECRET` |
| `BLOB_READ_WRITE_TOKEN` | `daily-job-agent` | Vercel Blob token for uploading tailored PDF resumes |
| `GEMINI_API_KEY` | `daily-job-agent` *(single-user fallback)* | Optional fallback Gemini key if not using multi-user BYOK |
| `JOBTRACK_API_KEY` | `daily-job-agent` *(single-user fallback)* | Optional personal API key for single-user mode |
| `MASTER_RESUME_JSON_B64` | `daily-job-agent` *(single-user fallback)* | Base64-encoded `master-resume.json` for single-user mode |
| `GEMINI_MODEL` | `daily-job-agent` *(optional)* | Override default Gemini model (`gemini-3.5-flash-lite`) |
