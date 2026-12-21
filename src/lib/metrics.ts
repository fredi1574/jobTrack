import { formatSalary, type CurrencyCode } from "@/lib/currency";
import type { Application } from "@prisma/client";

export interface DashboardKpiCounts {
  total: number;
  toApply: number;
  active: number;
  interviews: number;
  offers: number;
  addedThisWeek: number;
  interviewRate: number;
}

export function computeDashboardKpis(
  applications: Pick<Application, "status" | "appliedAt">[],
  nowMs = Date.now(),
): DashboardKpiCounts {
  let active = 0;
  let interviews = 0;
  let offers = 0;
  let toApply = 0;
  let addedThisWeek = 0;
  const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;

  for (const app of applications) {
    const status = app.status.toLowerCase();
    if (status === "to apply") toApply++;
    if (status === "applied" || status === "assessment") active++;
    if (status === "interview") interviews++;
    if (status === "offer") offers++;
    if (app.appliedAt && new Date(app.appliedAt).getTime() >= weekAgoMs) {
      addedThisWeek++;
    }
  }

  const appliedOrBeyond = Math.max(0, applications.length - toApply);
  const interviewRate =
    appliedOrBeyond > 0
      ? Math.round(((interviews + offers) / appliedOrBeyond) * 100)
      : 0;

  return {
    total: applications.length,
    toApply,
    active,
    interviews,
    offers,
    addedThisWeek,
    interviewRate,
  };
}

export interface StatisticsMetrics {
  total: number;
  activeCount: number;
  progressedCount: number;
  appliedOrBeyondCount: number;
  assessmentOrBeyondCount: number;
  interviewCount: number;
  offerCount: number;
  responseRate: string;
  interviewRate: string;
  offerRate: string;
  avgSalary: string | null;
}

export function computeStatisticsMetrics(
  applications: Pick<
    Application,
    "id" | "status" | "interviewDate" | "salary"
  >[],
  interviewedIdSet: Set<string>,
  currency: CurrencyCode,
): StatisticsMetrics {
  const total = applications.length;
  if (total === 0) {
    return {
      total: 0,
      activeCount: 0,
      progressedCount: 0,
      appliedOrBeyondCount: 0,
      assessmentOrBeyondCount: 0,
      interviewCount: 0,
      offerCount: 0,
      responseRate: "0%",
      interviewRate: "0%",
      offerRate: "0%",
      avgSalary: null,
    };
  }

  const activeCount = applications.filter((a) => {
    const s = a.status.toLowerCase();
    return s === "applied" || s === "assessment" || s === "interview";
  }).length;

  const progressedCount = applications.filter((a) => {
    const s = a.status.toLowerCase();
    return s !== "applied" && s !== "to apply";
  }).length;

  const interviewCount = applications.filter((a) => {
    const s = a.status.toLowerCase();
    return (
      s === "interview" ||
      s === "offer" ||
      Boolean(a.interviewDate) ||
      interviewedIdSet.has(a.id)
    );
  }).length;

  const offerCount = applications.filter(
    (a) => a.status.toLowerCase() === "offer",
  ).length;

  const salaries = applications
    .map((a) => a.salary)
    .filter((s): s is number => typeof s === "number" && s > 0);
  const avgSalary =
    salaries.length > 0
      ? formatSalary(
          salaries.reduce((sum, v) => sum + v, 0) / salaries.length,
          currency,
        )
      : null;

  const appliedOrBeyondCount = applications.filter(
    (a) => a.status.toLowerCase() !== "to apply",
  ).length;

  const assessmentOrBeyondCount = applications.filter((a) => {
    const s = a.status.toLowerCase();
    return (
      s === "assessment" ||
      s === "interview" ||
      s === "offer" ||
      Boolean(a.interviewDate) ||
      interviewedIdSet.has(a.id)
    );
  }).length;

  const pctOfApplied = (n: number) =>
    appliedOrBeyondCount > 0
      ? `${Math.min(100, Math.round((n / appliedOrBeyondCount) * 100))}%`
      : "0%";

  return {
    total,
    activeCount,
    progressedCount,
    appliedOrBeyondCount,
    assessmentOrBeyondCount,
    interviewCount,
    offerCount,
    responseRate: pctOfApplied(progressedCount),
    interviewRate: pctOfApplied(interviewCount),
    offerRate: pctOfApplied(offerCount),
    avgSalary,
  };
}
