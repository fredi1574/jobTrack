import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Calendar,
  CalendarCheck,
  Columns3,
  ListChecks,
  PieChart,
  Route,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { ElementType } from "react";
import AnimatedButtons from "./AnimatedButtons";
import AnimatedGradient from "./AnimatedGradient";
import AnimatedHeader from "./AnimatedHeader";

const PREVIEW_ROWS = [
  {
    company: "Stripe",
    role: "Senior Frontend Engineer",
    location: "Remote",
    date: "10/12/2026",
    status: "Offer",
    badge:
      "bg-emerald-500/15 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
  },
  {
    company: "Linear",
    role: "Product Engineer",
    location: "Tel-Aviv / Hybrid",
    date: "08/12/2026",
    status: "Interview",
    badge:
      "bg-purple-500/15 text-purple-700 ring-purple-500/25 dark:text-purple-300",
  },
  {
    company: "Vercel",
    role: "Full-Stack Developer",
    location: "Remote",
    date: "04/12/2026",
    status: "Assessment",
    badge:
      "bg-amber-500/15 text-amber-700 ring-amber-500/25 dark:text-amber-300",
  },
  {
    company: "Figma",
    role: "Design Systems Engineer",
    location: "London",
    date: "01/12/2026",
    status: "Applied",
    badge: "bg-sky-500/15 text-sky-700 ring-sky-500/25 dark:text-sky-300",
  },
];

export default function LandingPage() {
  const year = new Date().getFullYear();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-indigo-50/70 to-blue-100/70 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/60">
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
        <div className="border-border/80 bg-card/90 mt-10 w-full max-w-4xl overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl sm:mt-14">
          <div className="bg-muted/60 border-border/70 flex items-center justify-between gap-2 border-b px-3.5 py-2.5 sm:px-4">
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-rose-400" />
              <span className="size-2.5 rounded-full bg-amber-400" />
              <span className="size-2.5 rounded-full bg-emerald-400" />
            </div>
            <span className="text-muted-foreground truncate text-xs font-medium">
              JobTrack — Applications Pipeline
            </span>
            <span className="text-muted-foreground hidden shrink-0 items-center gap-1 text-[11px] sm:inline-flex">
              <Columns3 className="size-3" /> Table &amp; Board
            </span>
          </div>

          <div className="p-3.5 sm:p-6">
            {/* Mini KPI row */}
            <div className="mb-3.5 grid grid-cols-2 gap-2.5 sm:mb-4 sm:grid-cols-4 sm:gap-3">
              {[
                { label: "Total", value: "24" },
                { label: "In Progress", value: "11" },
                { label: "Interviews", value: "5" },
                { label: "Offers", value: "2" },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-background/80 border-border/70 rounded-lg border px-3 py-2 sm:py-2.5"
                >
                  <p className="text-muted-foreground text-[11px] font-medium">
                    {kpi.label}
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Mini table rows */}
            <div className="border-border/70 divide-border/60 divide-y overflow-hidden rounded-lg border">
              {PREVIEW_ROWS.map((row) => (
                <div
                  key={row.company}
                  className="bg-card grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-center gap-2 px-3 py-2.5 text-xs sm:grid-cols-[1.1fr_1.5fr_1fr_90px_auto] sm:gap-3 sm:px-3.5"
                >
                  <span className="truncate font-semibold">{row.company}</span>
                  <span className="text-muted-foreground truncate">
                    {row.role}
                  </span>
                  <span className="text-muted-foreground hidden truncate sm:block">
                    {row.location}
                  </span>
                  <span className="text-muted-foreground hidden tabular-nums sm:block">
                    {row.date}
                  </span>
                  <span
                    className={`inline-flex shrink-0 justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset sm:px-2.5 ${row.badge}`}
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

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
    <div className="bg-card/80 border-border/70 flex flex-col items-center rounded-xl border p-6 text-center shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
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
