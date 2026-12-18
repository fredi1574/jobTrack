import { Application } from "@prisma/client";

const MAX_CHART_DAYS = 730;
const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcMidnight(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export const generateChartDataByDate = (applications: Application[]) => {
  const validDates = applications
    .map((app) => (app.appliedAt ? new Date(app.appliedAt) : null))
    .filter((d): d is Date => d !== null && !Number.isNaN(d.getTime()));

  if (validDates.length === 0) {
    return [];
  }

  let minTs = validDates[0].getTime();
  let maxTs = minTs;
  for (let i = 1; i < validDates.length; i++) {
    const ts = validDates[i].getTime();
    if (ts < minTs) minTs = ts;
    if (ts > maxTs) maxTs = ts;
  }

  const earliestDate = toUtcMidnight(new Date(minTs));
  const latestAppDate = toUtcMidnight(new Date(maxTs));
  const today = toUtcMidnight(new Date());

  const endDate = latestAppDate > today ? latestAppDate : today;
  const minAllowedStart = new Date(endDate.getTime() - MAX_CHART_DAYS * DAY_MS);
  const startDate = earliestDate < minAllowedStart ? minAllowedStart : earliestDate;

  const spansMultipleYears =
    startDate.getUTCFullYear() !== endDate.getUTCFullYear();

  const dateCounts: Record<string, number> = {};
  for (const date of validDates) {
    const key = formatUtcDateKey(date);
    dateCounts[key] = (dateCounts[key] || 0) + 1;
  }

  const chartData: { date: string; count: number }[] = [];
  for (let ts = startDate.getTime(); ts <= endDate.getTime(); ts += DAY_MS) {
    const currentDate = new Date(ts);
    const key = formatUtcDateKey(currentDate);
    const displayDate = currentDate.toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      ...(spansMultipleYears ? { year: "2-digit" } : {}),
    });
    chartData.push({
      date: displayDate,
      count: dateCounts[key] || 0,
    });
  }

  return chartData;
};

function formatUtcDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
