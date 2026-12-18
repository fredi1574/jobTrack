import type { Application as PrismaApplication } from "@prisma/client";
import { formatDate } from "./time.utils";

function formatUtcDateOnly(dateInput: Date | string): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const prepareApplicationsForCsv = (
  applications: PrismaApplication[],
) => {
  return applications.map((application) => ({
    company: application.company,
    position: application.position,
    location: application.location,
    url: application.url ?? "",
    status: application.status,
    notes: application.notes ?? "",
    jobSource: application.jobSource ?? "",
    salary: application.salary ?? "",
    interviewDate: application.interviewDate
      ? formatDate(new Date(application.interviewDate), "dd/MM/yyyy HH:mm")
      : "",
    appliedAt: application.appliedAt
      ? formatUtcDateOnly(application.appliedAt)
      : "",
  }));
};
