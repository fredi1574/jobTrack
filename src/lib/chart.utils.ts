import { Application } from "@prisma/client";

const MAX_CHART_DAYS = 730;

export const generateChartDataByDate = (applications: Application[]) => {
  const validDates = applications
    .map((app) => (app.appliedAt ? new Date(app.appliedAt) : null))
    .filter((d): d is Date => d !== null && !Number.isNaN(d.getTime()));

  if (validDates.length === 0) {
    return [];
  }

  const timestamps = validDates.map((d) => d.getTime());
  const earliestDate = new Date(Math.min(...timestamps));
  const latestAppDate = new Date(Math.max(...timestamps));

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const endDate =
    latestAppDate > today ? new Date(latestAppDate) : new Date(today);
  endDate.setHours(0, 0, 0, 0);

  const minAllowedStart = new Date(endDate);
  minAllowedStart.setDate(minAllowedStart.getDate() - MAX_CHART_DAYS);

  const startDate =
    earliestDate < minAllowedStart ? minAllowedStart : new Date(earliestDate);
  startDate.setHours(0, 0, 0, 0);

  const spansMultipleYears = startDate.getFullYear() !== endDate.getFullYear();

  const dateCounts: Record<string, number> = {};
  for (const date of validDates) {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    const key = formatDateKey(normalized);
    dateCounts[key] = (dateCounts[key] || 0) + 1;
  }

  const chartData: { date: string; count: number }[] = [];
  const currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    const key = formatDateKey(currentDate);
    const displayDate = currentDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      ...(spansMultipleYears ? { year: "2-digit" } : {}),
    });
    chartData.push({
      date: displayDate,
      count: dateCounts[key] || 0,
    });
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return chartData;
};

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
