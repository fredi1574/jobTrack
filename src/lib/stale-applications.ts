export const STALE_STATUSES = ["Applied", "Assessment", "Interview"] as const;
export const STALE_THRESHOLD_DAYS = 7;

export function isApplicationStale(
  app: {
    status: string;
    lastStatusChangeDate?: Date | string | null;
    appliedAt: Date | string;
  },
  now = new Date(),
  thresholdDays = STALE_THRESHOLD_DAYS,
): boolean {
  if (!STALE_STATUSES.includes(app.status as (typeof STALE_STATUSES)[number])) {
    return false;
  }
  const refDate = new Date(app.lastStatusChangeDate || app.appliedAt);
  if (Number.isNaN(refDate.getTime())) return false;
  const diffMs = now.getTime() - refDate.getTime();
  return diffMs >= thresholdDays * 24 * 60 * 60 * 1000;
}

export function getDaysSinceUpdate(
  app: {
    lastStatusChangeDate?: Date | string | null;
    appliedAt: Date | string;
  },
  now = new Date(),
): number {
  const refDate = new Date(app.lastStatusChangeDate || app.appliedAt);
  if (Number.isNaN(refDate.getTime())) return 0;
  return Math.max(
    0,
    Math.floor((now.getTime() - refDate.getTime()) / (24 * 60 * 60 * 1000)),
  );
}
