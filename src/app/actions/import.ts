"use server";

import { getServerAuthSession } from "@/lib/auth";
import { POSSIBLE_APPLICATION_STATUSES } from "@/lib/statuses";
import { prisma } from "@/lib/prisma";
import { ensureUrlProtocol, parseDateString } from "@/lib/utils";
import { ActionResult } from "@/types/actions";
import { applicationsTag } from "@/lib/cache-tags";
import { parse } from "csv-parse/sync";
import { revalidatePath, revalidateTag } from "next/cache";

const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MAX_CSV_ROWS = 5000;
const ALLOWED_CSV_MIME_TYPES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain",
  "",
]);

function normalizeStatus(rawStatus: string | undefined): string {
  const cleaned = rawStatus?.trim().toLowerCase();
  if (!cleaned) return "Applied";
  const matched = POSSIBLE_APPLICATION_STATUSES.find(
    (s) => s.toLowerCase() === cleaned,
  );
  return matched ?? "Applied";
}

const MAX_PG_INT4 = 2_147_483_647;

function parseSafeSalary(rawSalary: string | undefined): number | null {
  if (!rawSalary) return null;
  const cleaned = rawSalary.replace(/[,₪$€£\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const parsed = parseInt(cleaned, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= MAX_PG_INT4
    ? parsed
    : null;
}

export async function importApplications(
  _previousState: ActionResult | undefined | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const fileValue = formData.get("file");
  const file = fileValue instanceof File ? fileValue : null;

  if (!file || file.size === 0) {
    return { success: false, error: "No file uploaded." };
  }

  const hasCsvExtension = file.name.toLowerCase().endsWith(".csv");
  if (!hasCsvExtension || !ALLOWED_CSV_MIME_TYPES.has(file.type)) {
    return { success: false, error: "Please select a valid .csv file." };
  }

  if (file.size > MAX_CSV_BYTES) {
    return { success: false, error: "CSV file must be smaller than 5MB." };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const csvString = buffer.toString("utf-8");

    const records = parse(csvString, {
      columns: true,
      skip_empty_lines: true,
      bom: true,
      trim: true,
      relax_column_count: true,
    }) as Record<string, string | undefined>[];

    if (records.length === 0) {
      return { success: false, error: "The CSV file contains no rows." };
    }

    if (records.length > MAX_CSV_ROWS) {
      return {
        success: false,
        error: `CSV import is limited to ${MAX_CSV_ROWS} rows per upload.`,
      };
    }

    const userId = session.user.id;
    const applicationsToCreate = records
      .map((record) => {
        const getVal = (key: string): string | undefined => {
          const recordKey = Object.keys(record).find(
            (k) => k.toLowerCase().trim() === key,
          );
          return recordKey ? record[recordKey]?.trim() : undefined;
        };

        const company = getVal("company") || "";
        const position = getVal("position") || "";
        if (!company && !position) {
          return null;
        }

        const rawAppliedAt = getVal("appliedat");
        const rawInterviewDate = getVal("interviewdate");
        const status = normalizeStatus(getVal("status"));

        return {
          UserId: userId,
          company: (company || "Unknown Company").slice(0, 200),
          position: (position || "Unknown Position").slice(0, 200),
          location: (getVal("location") || "Unspecified").slice(0, 200),
          url: ensureUrlProtocol(getVal("url")?.slice(0, 2000)),
          status,
          notes: getVal("notes")?.slice(0, 10000) || null,
          resumeUrl: ensureUrlProtocol(getVal("resumeurl")?.slice(0, 2000)),
          appliedAt: rawAppliedAt
            ? parseDateString(rawAppliedAt) ?? new Date()
            : new Date(),
          interviewDate:
            status === "Interview" && rawInterviewDate
              ? parseDateString(rawInterviewDate)
              : null,
          jobSource: getVal("jobsource")?.slice(0, 200) || null,
          salary: parseSafeSalary(getVal("salary")),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (applicationsToCreate.length === 0) {
      return {
        success: false,
        error:
          "No valid application rows found (ensure 'company' or 'position' columns exist).",
      };
    }

    const CHUNK_SIZE = 500;
    for (let i = 0; i < applicationsToCreate.length; i += CHUNK_SIZE) {
      const chunk = applicationsToCreate.slice(i, i + CHUNK_SIZE);
      const created = await prisma.application.createManyAndReturn({
        data: chunk,
        select: { id: true, status: true, appliedAt: true },
      });
      if (created.length > 0) {
        await prisma.applicationStatusHistory
          .createMany({
            data: created.map((app) => ({
              applicationId: app.id,
              fromStatus: null,
              toStatus: app.status,
              changedAt: app.appliedAt,
            })),
          })
          .catch(() => {});
      }
    }

    revalidateTag(applicationsTag(session.user.id));
    revalidatePath("/");
    revalidatePath("/statistics");
    return {
      success: true,
      message: `Imported ${applicationsToCreate.length} application${applicationsToCreate.length === 1 ? "" : "s"} successfully!`,
    };
  } catch (error) {
    console.error("Error importing CSV:", error);
    return {
      success: false,
      error: "Failed to import CSV. Please check the file format.",
    };
  }
}
