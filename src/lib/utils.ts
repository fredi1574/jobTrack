import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const getAccordionContentStyling = (status: string) => {
  const statusLower = status.toLowerCase();

  switch (statusLower) {
    case "to apply":
      return "bg-[#EEF2FF] dark:bg-indigo-900/20";
    case "rejected":
      return "bg-[#FFF1F1] dark:bg-red-900/20";
    case "offer":
      return "bg-[#EBFBFA] dark:bg-green-900/30";
    case "applied":
      return "bg-[#EBF8FF] dark:bg-sky-900/20";
    case "assessment":
      return "bg-[#FFF8E6] dark:bg-yellow-900/20";
    case "interview":
      return "bg-[#F2F0FF] dark:bg-purple-900/20";
    default:
      return "bg-gray-50/50 dark:bg-slate-800/50";
  }
};

export function ensureUrlProtocol(
  url: string | null | undefined,
): string | null {
  const trimmedUrl = url?.trim();
  if (!trimmedUrl) {
    return null;
  }

  if (
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmedUrl) &&
    !/^https?:\/\//i.test(trimmedUrl)
  ) {
    return null;
  }

  const urlWithProtocol = /^https?:\/\//i.test(trimmedUrl)
    ? trimmedUrl
    : `https://${trimmedUrl}`;

  try {
    const parsed = new URL(urlWithProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function buildValidUtcDate(
  year: number,
  month: number,
  day: number,
): Date | null {
  if (
    year < 1990 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function parseDateString(dateString: string): Date | null {
  const trimmed = dateString?.trim();
  if (!trimmed) {
    return null;
  }

  const datePart = trimmed.split(/\s+/)[0];

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(datePart);
  if (isoMatch) {
    return buildValidUtcDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
    );
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(datePart);
  if (dmyMatch) {
    return buildValidUtcDate(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]),
      Number(dmyMatch[1]),
    );
  }

  const spaceMatch = /^(\d{1,2})\s+(\d{1,2})\s+(\d{4})$/.exec(trimmed);
  if (spaceMatch) {
    return buildValidUtcDate(
      Number(spaceMatch[3]),
      Number(spaceMatch[2]),
      Number(spaceMatch[1]),
    );
  }

  const fallback = new Date(trimmed);
  if (
    !Number.isNaN(fallback.getTime()) &&
    fallback.getUTCFullYear() >= 1990 &&
    fallback.getUTCFullYear() <= 2100
  ) {
    return fallback;
  }

  return null;
}
