import { parseISO } from "date-fns";

export const getDaysSince = (dateInput: string | Date): number => {
  const date = typeof dateInput === "string" ? parseISO(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return 0;

  const diffMs = Date.now() - date.getTime();
  if (diffMs <= 0) return 0;

  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
};
