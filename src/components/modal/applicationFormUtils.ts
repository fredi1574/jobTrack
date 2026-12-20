export interface ApplicationFormValues {
  company: string;
  position: string;
  location: string;
  url: string;
  appliedAt: string;
  jobSource: string;
  salary: string;
  status: string;
  notes: string;
  interviewDate: string;
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toLocalDateTimeInput(dateValue: Date | string | null): string {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function localDateTimeToUtcIso(value: string): string {
  if (!value.trim()) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export function toUtcDateInput(dateValue: Date | string | null): string {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

export function buildApplicationFormData(
  values: ApplicationFormValues,
  resumeFile: File | null,
  id?: string,
): FormData {
  const payload = new FormData();
  if (id) {
    payload.set("id", id);
  }
  payload.set("company", values.company);
  payload.set("position", values.position);
  payload.set("location", values.location);
  payload.set("url", values.url);
  payload.set("appliedAt", values.appliedAt);
  payload.set("jobSource", values.jobSource);
  payload.set("salary", values.salary);
  payload.set("status", values.status);
  payload.set("notes", values.notes);
  payload.set(
    "interviewDate",
    values.status === "Interview"
      ? localDateTimeToUtcIso(values.interviewDate)
      : "",
  );
  if (resumeFile) {
    payload.set("resumeFile", resumeFile);
  }
  return payload;
}
