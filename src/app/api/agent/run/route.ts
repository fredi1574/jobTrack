import { getServerAuthSession } from "@/lib/auth";
import { triggerManualJobSearch } from "@/lib/job-search-trigger";
import { NextResponse } from "next/server";

export async function POST() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await triggerManualJobSearch(session.user.id);
  return NextResponse.json(
    result.ok
      ? { ok: true, message: result.message }
      : {
          ok: false,
          error: result.error,
          ...(result.cooldownRemainingSeconds
            ? { cooldownRemainingSeconds: result.cooldownRemainingSeconds }
            : {}),
        },
    { status: result.status },
  );
}
