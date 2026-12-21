import "server-only";

import { getServerAuthSession } from "@/lib/auth";
import { applicationsTag, settingsTag } from "@/lib/cache-tags";
import { revalidatePath, revalidateTag } from "next/cache";

export async function getAuthUserId(): Promise<string | null> {
  const session = await getServerAuthSession();
  return session?.user?.id ?? null;
}

export function revalidateSettingsViews(
  userId: string,
  includeAppViews = false,
): void {
  revalidateTag(settingsTag(userId));
  revalidatePath("/settings");
  if (includeAppViews) {
    revalidatePath("/");
    revalidatePath("/statistics");
  }
}

export function revalidateApplicationViews(userId: string): void {
  revalidateTag(applicationsTag(userId));
  revalidatePath("/");
  revalidatePath("/statistics");
}
