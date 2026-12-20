import { parseISO } from "date-fns";

export const getDaysSince = (dateInput: string | Date): number => {
  const date = typeof dateInput === "string" ? parseISO(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return 0;

  const diffMs = Date.now() - date.getTime();
  if (diffMs <= 0) return 0;

  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};

export function formatUtcDate(
  dateInput: Date | string | null | undefined,
  fallback = "—",
): string {
  if (!dateInput) return fallback;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return fallback;
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export function formatUtcShortDate(
  dateInput: Date | string | null | undefined,
): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}`;
}
