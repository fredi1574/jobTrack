import { POSSIBLE_APPLICATION_STATUSES } from "@/lib/statuses";
import { z } from "zod";

export const applicationStatusSchema = z.enum(POSSIBLE_APPLICATION_STATUSES);

const MAX_PG_INT4 = 2_147_483_647;

const optionalPositiveInt = z
  .string()
  .trim()
  .optional()
  .transform((val) => {
    if (!val) return null;
    const cleaned = val.replace(/[,₪$€£\s]/g, "");
    if (!/^\d+$/.test(cleaned)) return Number.NaN;
    return parseInt(cleaned, 10);
  })
  .refine(
    (val) =>
      val === null ||
      (Number.isInteger(val) && val > 0 && val <= MAX_PG_INT4),
    {
      message: "Salary must be a positive whole number.",
    },
  );

const dateOnlySchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => {
    if (!val) return new Date();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }
    return parsed;
  })
  .refine((val): val is Date => val !== null && !Number.isNaN(val.getTime()), {
    message: "Please provide a valid date.",
  });

const optionalDateTimeSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => {
    if (!val) return null;
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? "INVALID" : parsed;
  })
  .refine((val): val is Date | null => val !== "INVALID", {
    message: "Please provide a valid interview date and time.",
  });

export const applicationFormSchema = z.object({
  company: z.string().trim().min(1, "Company name is required.").max(200),
  position: z.string().trim().min(1, "Position is required.").max(200),
  location: z.string().trim().min(1, "Location is required.").max(200),
  status: applicationStatusSchema,
  url: z.string().trim().max(2000).optional().default(""),
  appliedAt: dateOnlySchema,
  notes: z.string().trim().max(10000).optional().default(""),
  jobSource: z.string().trim().max(200).optional().default(""),
  salary: optionalPositiveInt,
  interviewDate: optionalDateTimeSchema,
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Contact name is required.").max(200),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(254)
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(50).optional().or(z.literal("")),
  notes: z.string().trim().max(5000).optional().or(z.literal("")),
  company: z.string().trim().max(200).optional().or(z.literal("")),
  position: z.string().trim().max(200).optional().or(z.literal("")),
  applicationId: z.string().trim().max(100).optional().nullable().or(z.literal("")),
});

export const registerSchema = z.object({
  name: z.string().trim().max(100).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Invalid email format")
    .max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(72, "Password must be at most 72 characters long."),
  inviteCode: z.string().trim().max(100).optional().or(z.literal("")),
});

export function formatZodFieldErrors(
  error: z.ZodError,
): Record<string, string[]> {
  const flattened = error.flatten().fieldErrors;
  const result: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(flattened)) {
    if (value && value.length > 0) {
      result[key] = value;
    }
  }
  return result;
}
