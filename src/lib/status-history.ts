import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Persists a status transition in ApplicationStatusHistory.
 * Non-fatal so application mutations never fail if history logging errors.
 */
export async function recordStatusTransition(
  applicationId: string,
  fromStatus: string | null,
  toStatus: string,
): Promise<void> {
  if (fromStatus === toStatus) return;
  try {
    await prisma.applicationStatusHistory.create({
      data: {
        applicationId,
        fromStatus,
        toStatus,
      },
    });
  } catch (error) {
    console.warn("Could not record application status history:", error);
  }
}
