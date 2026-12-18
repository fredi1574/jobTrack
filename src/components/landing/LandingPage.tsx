import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bot,
  Calendar,
  CalendarCheck,
  FileText,
  ListChecks,
  PieChart,
  Route,
  Send,
  Sparkles,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { ElementType } from "react";
import AnimatedButtons from "./AnimatedButtons";
import AnimatedGradient from "./AnimatedGradient";
import AnimatedHeader from "./AnimatedHeader";
import LandingPreviewMockup from "./LandingPreviewMockup";

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="bg-background relative flex min-h-screen flex-col overflow-hidden">
      <AnimatedGradient />

      {/* Sticky Top Navbar */}
      <header className="bg-background/75 border-border/60 sticky top-0 z-30 border-b backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo className="size-8" />
            <span className="text-lg font-bold tracking-tight">JobTrack</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign In</Link>
            </Button>
            <Button variant="default" size="sm" asChild>
              <Link href="/register">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-grow flex-col items-center px-4 pt-10 pb-16 sm:px-6 sm:pt-14 sm:pb-20 lg:px-8">
        {/* Hero */}
        <div className="mx-auto max-w-4xl text-center">
          <AnimatedHeader />
          <AnimatedButtons />
        </div>

        {/* Product Dashboard Preview Mockup */}
        <LandingPreviewMockup />

        {/* AI Discovery → Tailor PDF → 1-Tap Telegram Showcase */}
        <section className="mt-14 w-full sm:mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="bg-primary/10 text-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
              <Sparkles className="size-3.5" /> Autonomous AI Job Agent
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Discover, tailor, and apply in one tap
            </h2>
            <p className="text-muted-foreground mt-2 text-sm">
              Connect your free Google Gemini key and Telegram once. JobTrack
              scans top tech boards twice a day, tailors a 1-page ATS PDF for
              each match, and pings your phone.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.15fr_1fr]">
            {/* 3-Step Flow */}
            <div className="space-y-3 text-left">
              {[
                {
                  step: "01",
                  icon: Bot,
                  title: "Multi-Board AI Discovery",
                  desc: "Scrapes Greenhouse, Lever, Ashby, SmartRecruiters, LinkedIn, Remotive & Israeli tech boards and scores every role 0–100 against your master resume.",
                },
                {
                  step: "02",
                  icon: FileText,
                  title: "Instant Tailored 1-Page PDF",
                  desc: "Selects the best resume track (DevOps, Full-Stack, Backend, or Frontend), tailors your summary strictly from verified facts, and attaches a ready-to-send PDF.",
                },
                {
                  step: "03",
                  icon: Send,
                  title: "1-Tap Telegram Triage",
                  desc: "Tap Mark Applied, Save for Later, or Skip right from Telegram — your dashboard, Kanban board, and statistics stay automatically synced.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="bg-card/85 border-border/70 flex items-start gap-3.5 rounded-xl border p-4 shadow-xs backdrop-blur-md"
                  >
                    <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                      <Icon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-primary font-mono text-[11px] font-semibold">
                          {item.step}
                        </span>
                        <h3 className="text-sm font-semibold">{item.title}</h3>
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Realistic Telegram Alert Mockup */}
            <div className="border-border/80 bg-card/90 mx-auto w-full max-w-md overflow-hidden rounded-2xl border shadow-xl backdrop-blur-xl">
              <div className="bg-muted/60 border-border/70 flex items-center justify-between border-b px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full text-xs font-bold">
                    JT
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-semibold">JobTrack Alerts Bot</p>
                    <p className="text-muted-foreground text-[10px]">
                      bot · instant match alert
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  92/100 Match
                </span>
              </div>

              <div className="space-y-3 p-4 text-left text-xs">
                <div className="bg-muted/50 border-border/60 space-y-1.5 rounded-xl border p-3.5">
                  <p className="font-semibold">
                    Monday.com — Junior Full-Stack Engineer
                  </p>
                  <p className="text-muted-foreground">
                    📍 Tel Aviv, Israel (Hybrid)
                  </p>
                  <p className="text-muted-foreground">
                    🎯 Match: <strong className="text-foreground">92/100</strong>{" "}
                    (FULLSTACK)
                  </p>
                  <p className="text-muted-foreground pt-1 leading-relaxed">
                    Strong match on React, TypeScript, Node.js, and Docker CI/CD
                    projects from your verified master resume.
                  </p>
                </div>

                {/* Inline Telegram Keyboard Mockup */}
                <div className="space-y-1.5 font-medium">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-primary/10 text-primary border-primary/20 rounded-lg border py-1.5 text-center text-[11px]">
                      🔗 Open Job
                    </div>
                    <div className="bg-primary/10 text-primary border-primary/20 rounded-lg border py-1.5 text-center text-[11px]">
                      📄 Tailored CV
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="bg-emerald-500/12 border-emerald-500/25 rounded-lg border py-1.5 text-center text-[11px] text-emerald-700 dark:text-emerald-300">
                      ✅ Applied
                    </div>
                    <div className="bg-muted border-border rounded-lg border py-1.5 text-center text-[11px]">
                      📌 Save
                    </div>
                    <div className="bg-rose-500/10 border-rose-500/20 rounded-lg border py-1.5 text-center text-[11px] text-rose-700 dark:text-rose-300">
                      ❌ Skip
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Why Use JobTrack */}
        <section className="mt-14 w-full text-center sm:mt-20">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Why use JobTrack?
          </h2>
          <p className="text-muted-foreground mx-auto mt-2 max-w-2xl text-sm">
            Everything you need to stay organized from your first application to
            your signed offer.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            <FeatureCard
              icon={Route}
              title="Track every stage"
              description="Manage applications in a crisp table or drag-and-drop Kanban board with notes, resumes, contacts, and salary info."
            />
            <FeatureCard
              icon={Calendar}
              title="Never miss a follow-up"
              description="See upcoming interviews and automatic no-response reminders in your Schedule drawer so opportunities never slip away."
            />
            <FeatureCard
              icon={BarChart}
              title="Understand your funnel"
              description="Track response rates, interview conversion, average salary, and top sources with interactive charts."
            />
          </div>
        </section>

        {/* How it Works */}
        <section className="mt-14 w-full text-center sm:mt-20">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              icon={Upload}
              title="Import or add"
              description="Import your existing spreadsheet from CSV or add new roles in seconds."
            />
            <FeatureCard
              icon={ListChecks}
              title="Update your pipeline"
              description="Move applications across statuses via dropdown or drag-and-drop board."
            />
            <FeatureCard
              icon={CalendarCheck}
              title="Stay on schedule"
              description="Track interview times and follow up when companies go quiet."
            />
            <FeatureCard
              icon={PieChart}
              title="Optimize your search"
              description="Spot which roles, companies, and sources convert best for you."
            />
          </div>
        </section>
      </main>

      <footer className="border-border/60 relative z-20 border-t py-6 text-center text-sm text-slate-600 dark:text-slate-400">
        <p>© {year} JobTrack. All rights reserved.</p>
        <div className="mt-2 flex items-center justify-center gap-4">
          <Link href="/privacy" className="hover:text-foreground hover:underline">
            Privacy Policy
          </Link>
          <Link href="/support" className="hover:text-foreground hover:underline">
            Support
          </Link>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-card/85 border-border/70 surface-elevated flex flex-col items-center rounded-xl border p-6 text-center backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {description}
      </p>
    </div>
  );
}
