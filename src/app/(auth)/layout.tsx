import { getServerAuthSession } from "@/lib/auth";
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Send,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerAuthSession();
  if (session?.user?.id) {
    redirect("/");
  }

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2 dark:bg-slate-950">
      {/* Left column: Form */}
      <div className="flex flex-col justify-between px-5 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-80 dark:text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
              <Briefcase className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold tracking-tight">jobTrack</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        <main className="mx-auto my-8 w-full max-w-[400px]">{children}</main>

        <footer className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
          <span>© {new Date().getFullYear()} jobTrack</span>
          <div className="flex items-center gap-4">
            <Link
              href="/privacy"
              className="transition-colors hover:text-slate-600 dark:hover:text-slate-300"
            >
              Privacy
            </Link>
            <Link
              href="/support"
              className="transition-colors hover:text-slate-600 dark:hover:text-slate-300"
            >
              Support
            </Link>
          </div>
        </footer>
      </div>

      {/* Right column: Brand showcase (desktop only) */}
      <aside className="relative hidden overflow-hidden border-l border-slate-200 bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between dark:border-slate-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-indigo-600/15 blur-3xl"
        />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            Autonomous Job Search Copilot
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Your job search, organized and on autopilot.
            </h2>
            <p className="text-sm leading-relaxed text-slate-400">
              Track every application from discovery to offer while your AI
              agent scouts matching roles and tailors your resume automatically.
            </p>
          </div>

          {/* Preview alert card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 shadow-xl backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
                  <Send className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-medium text-blue-400">
                    Telegram Alert · Just now
                  </p>
                  <p className="text-sm font-semibold text-white">
                    Senior Full-Stack Engineer
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                94% Fit
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
              <span>Tailored PDF resume attached</span>
              <span className="font-medium text-blue-400">
                Saved to To Apply →
              </span>
            </div>
          </div>

          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-400" />
              Kanban board, table view, and conversion funnel analytics
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-400" />
              AI-scored job discovery with instant Telegram notifications
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-400" />
              Link recruiter contacts and track every status transition
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Built for focused, high-signal job hunting.
        </p>
      </aside>
    </div>
  );
}
