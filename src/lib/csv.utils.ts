import type { Application as PrismaApplication } from "@prisma/client";
import { formatDate } from "./time.utils";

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
      ? formatDate(new Date(application.appliedAt), "yyyy-MM-dd")
      : "",
  }));
};
