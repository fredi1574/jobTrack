import { getServerAuthSession } from "@/lib/auth";
import { triggerManualJobSearch } from "@/lib/job-search-trigger";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";

export async function POST() {
  const startedAt = performance.now();
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await triggerManualJobSearch(session.user.id);
    metric("agent.manual_run", 1, {
      outcome: result.ok ? "triggered" : `status_${result.status}`,
    });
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
  } finally {
    metric("agent.manual_run.duration_ms", performance.now() - startedAt);
  }
}
