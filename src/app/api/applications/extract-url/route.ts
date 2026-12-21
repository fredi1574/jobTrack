import { getServerAuthSession } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import {
  extractFallbackJobDetails,
  extractJobWithGemini,
  extractJsonLdJobPosting,
} from "@/lib/job-url-extractor";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { fetchExternalHtmlSafely, validateSafeExternalUrl } from "@/lib/ssrf";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`extract-url:${session.user.id}`, {
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  let body: { url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const initialUrl = await validateSafeExternalUrl(body.url || "");
  if (!initialUrl) {
    return NextResponse.json(
      { error: "Please enter a valid public http(s) job URL." },
      { status: 400 },
    );
  }

  try {
    const fetchResult = await fetchExternalHtmlSafely(initialUrl);
    if (!fetchResult.ok) {
      metric("applications.extract_url", 1, { outcome: fetchResult.outcome });
      return NextResponse.json(
        { error: fetchResult.error },
        { status: fetchResult.status },
      );
    }

    const { html, finalUrl } = fetchResult;
    const jsonLd = extractJsonLdJobPosting(html);
    const fallback = extractFallbackJobDetails(jsonLd, html, finalUrl);

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { geminiApiKeyEncrypted: true },
    });

    let geminiKey = user?.geminiApiKeyEncrypted
      ? decryptSecret(user.geminiApiKeyEncrypted)
      : null;
    const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
    if (!geminiKey && ownerId && session.user.id === ownerId) {
      geminiKey = process.env.GEMINI_API_KEY?.trim() || null;
    }

    if (!geminiKey) {
      metric("applications.extract_url", 1, { outcome: "fallback_no_key" });
      return NextResponse.json({ data: fallback, usedAi: false });
    }

    const aiResult = await extractJobWithGemini({
      geminiKey,
      html,
      jsonLd,
      parsedUrl: finalUrl,
      fallback,
    });

    if (!aiResult.ok) {
      metric("applications.extract_url", 1, { outcome: aiResult.outcome });
      return NextResponse.json({ data: fallback, usedAi: false });
    }

    metric("applications.extract_url", 1, { outcome: "success" });
    return NextResponse.json({ data: aiResult.data, usedAi: true });
  } catch (error) {
    console.error("Extract URL error:", error);
    metric("applications.extract_url", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Failed to extract job details from that URL." },
      { status: 500 },
    );
  } finally {
    metric("applications.extract_url.duration_ms", performance.now() - startedAt);
  }
}
