export const POSSIBLE_APPLICATION_STATUSES = [
  "To Apply",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
] as const;

export type ApplicationStatusValue =
  (typeof POSSIBLE_APPLICATION_STATUSES)[number];
