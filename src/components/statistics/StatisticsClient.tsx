"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Application as PrismaApplication } from "@prisma/client";
import { Award, Percent, TrendingUp, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import ApplicationNumbers from "./ApplicationNumbers";
import ApplicationsByCompany from "./ApplicationsByCompany";
import ApplicationsByDate from "./ApplicationsByDate";
import LocationDistribution from "./ApplicationsByLocation";
import ApplicationsByPosition from "./ApplicationsByPosition";
import { ApplicationsBySource } from "./ApplicationsBySource";
import StatusDistribution from "./StatusDistribution";

export default function StatisticsClient({
  initialApplications,
}: {
  initialApplications: PrismaApplication[];
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRangeFilter, setDateRangeFilter] = useState("all");

  const uniqueStatuses = useMemo(() => {
    const statuses = new Set(
      initialApplications
        .map((app) => app.status?.trim())
        .filter((s): s is string => Boolean(s)),
    );
    return ["all", ...Array.from(statuses)];
  }, [initialApplications]);

  const filteredApplications = useMemo(() => {
    let filtered = initialApplications;

    if (statusFilter !== "all") {
      filtered = filtered.filter((app) => app.status === statusFilter);
    }

    if (dateRangeFilter !== "all") {
      const days = parseInt(dateRangeFilter, 10);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      cutoffDate.setHours(0, 0, 0, 0);

      filtered = filtered.filter((app) => {
        if (!app.appliedAt) return false;
        return new Date(app.appliedAt) >= cutoffDate;
      });
    }

    return filtered;
  }, [initialApplications, statusFilter, dateRangeFilter]);

  const applicationsBySource = useMemo(() => {
    const sourceCounts: Record<string, number> = {};
    for (const app of filteredApplications) {
      const source = app.jobSource?.trim() || "Unknown";
      sourceCounts[source] = (sourceCounts[source] || 0) + 1;
    }
    return Object.entries(sourceCounts)
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredApplications]);

  const conversionMetrics = useMemo(() => {
    const total = filteredApplications.length;
    if (total === 0) {
      return {
        responseRate: "0%",
        interviewRate: "0%",
        offerRate: "0%",
        avgSalary: "—",
      };
    }

    const progressed = filteredApplications.filter(
      (a) => a.status.toLowerCase() !== "applied",
    ).length;
    const interviewsOrOffers = filteredApplications.filter((a) => {
      const s = a.status.toLowerCase();
      return s === "interview" || s === "offer";
    }).length;
    const offers = filteredApplications.filter(
      (a) => a.status.toLowerCase() === "offer",
    ).length;

    const salaries = filteredApplications
      .map((a) => a.salary)
      .filter((s): s is number => typeof s === "number" && s > 0);
    const avgSalary =
      salaries.length > 0
        ? `₪${Math.round(
            salaries.reduce((sum, v) => sum + v, 0) / salaries.length,
          ).toLocaleString("en-IL")}`
        : "—";

    const pct = (n: number) => `${Math.round((n / total) * 100)}%`;

    return {
      responseRate: pct(progressed),
      interviewRate: pct(interviewsOrOffers),
      offerRate: pct(offers),
      avgSalary,
    };
  }, [filteredApplications]);

  return (
    <div className="container mx-auto max-w-7xl p-4 md:p-6 lg:p-8">
      {/* Header and Filters */}
      <div className="mb-6 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Statistics
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Analyze your conversion funnel, activity trends, and top sources.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:items-center sm:gap-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <Label htmlFor="status-filter" className="text-xs font-medium">
              Status
            </Label>
            <Select onValueChange={setStatusFilter} defaultValue="all">
              <SelectTrigger
                id="status-filter"
                className="h-10 w-full sm:h-9 sm:w-36"
              >
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {uniqueStatuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <Label htmlFor="date-range-filter" className="text-xs font-medium">
              Date Range
            </Label>
            <Select onValueChange={setDateRangeFilter} defaultValue="all">
              <SelectTrigger
                id="date-range-filter"
                className="h-10 w-full sm:h-9 sm:w-40"
              >
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="7">Last 7 Days</SelectItem>
                <SelectItem value="30">Last 30 Days</SelectItem>
                <SelectItem value="90">Last 90 Days</SelectItem>
                <SelectItem value="180">Last 180 Days</SelectItem>
                <SelectItem value="365">Last 365 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Status Counts Row */}
      <div className="mb-4">
        <ApplicationNumbers applications={filteredApplications} />
      </div>

      {/* Conversion Funnel & Salary KPIs */}
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Card className="gap-2 py-3.5 sm:py-4">
          <CardContent className="flex items-center justify-between gap-2 px-3 sm:px-4">
            <div className="min-w-0">
              <p className="text-muted-foreground truncate text-xs font-medium">
                Response Rate
              </p>
              <p className="mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl">
                {conversionMetrics.responseRate}
              </p>
            </div>
            <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-9">
              <Percent className="size-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="gap-2 py-3.5 sm:py-4">
          <CardContent className="flex items-center justify-between gap-2 px-3 sm:px-4">
            <div className="min-w-0">
              <p className="text-muted-foreground truncate text-xs font-medium">
                Interview Rate
              </p>
              <p className="mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl">
                {conversionMetrics.interviewRate}
              </p>
            </div>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-purple-500/12 text-purple-600 sm:size-9 dark:text-purple-400">
              <TrendingUp className="size-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="gap-2 py-3.5 sm:py-4">
          <CardContent className="flex items-center justify-between gap-2 px-3 sm:px-4">
            <div className="min-w-0">
              <p className="text-muted-foreground truncate text-xs font-medium">
                Offer Rate
              </p>
              <p className="mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl">
                {conversionMetrics.offerRate}
              </p>
            </div>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 sm:size-9 dark:text-emerald-400">
              <Award className="size-4" />
            </div>
          </CardContent>
        </Card>

        <Card className="gap-2 py-3.5 sm:py-4">
          <CardContent className="flex items-center justify-between gap-2 px-3 sm:px-4">
            <div className="min-w-0">
              <p className="text-muted-foreground truncate text-xs font-medium">
                Average Salary
              </p>
              <p className="mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl">
                {conversionMetrics.avgSalary}
              </p>
            </div>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 sm:size-9 dark:text-amber-400">
              <Wallet className="size-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base sm:text-lg">
              Status Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <StatusDistribution applications={filteredApplications} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base sm:text-lg">
              Applications by Date
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ApplicationsByDate applications={filteredApplications} />
          </CardContent>
        </Card>
      </div>

      {/* Breakdown Charts — Spacious 2x2 Horizontal Bar Grid */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base sm:text-lg">Top Positions</CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ApplicationsByPosition applications={filteredApplications} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base sm:text-lg">Top Companies</CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ApplicationsByCompany applications={filteredApplications} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base sm:text-lg">Top Locations</CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <LocationDistribution applications={filteredApplications} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="px-4 sm:px-6">
            <CardTitle className="text-base sm:text-lg">
              Applications by Source
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <ApplicationsBySource data={applicationsBySource} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
