import { getServerAuthSession } from "@/lib/auth";
import { settingsTag } from "@/lib/cache-tags";
import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { Prisma } from "@prisma/client";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(`parse-resume:${session.user.id}`, {
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSeconds);
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { geminiApiKeyEncrypted: true },
  });

  let geminiKey = user?.geminiApiKeyEncrypted
    ? decryptSecret(user.geminiApiKeyEncrypted)
    : null;

  // Owner fallback ONLY if this user is the configured owner
  const ownerId = process.env.JOBTRACK_AGENT_USER_ID?.trim();
  if (!geminiKey && ownerId && session.user.id === ownerId) {
    geminiKey = process.env.GEMINI_API_KEY?.trim() || null;
  }

  if (!geminiKey) {
    return NextResponse.json(
      {
        error:
          "Please save your Gemini API key above first — it is used to parse your PDF resume.",
      },
      { status: 400 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form upload." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please select a PDF file to upload." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_PDF_BYTES) {
    return NextResponse.json(
      { error: "PDF file must be between 1 byte and 5 MB." },
      { status: 400 },
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  if (!buf.subarray(0, 5).toString("ascii").startsWith("%PDF-")) {
    return NextResponse.json(
      { error: "Uploaded file is not a valid PDF document." },
      { status: 400 },
    );
  }

  const model = (
    process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
  ).trim();

  const prompt = `Extract all facts from the attached resume PDF into a clean JSON object with this EXACT schema (do NOT invent or fabricate any skills, dates, companies, metrics, or links — only use what is in the PDF).

IMPORTANT EXPERIENCE RULE:
- If the candidate held multiple distinct roles, titles, or a promotion at the same company (for example, a DevOps role and an IT role at the same company), create a SEPARATE object in the "experience" array for each distinct role with its own title, period, and bullets. Do NOT merge distinct roles (such as DevOps and IT) into a single combined experience entry.

Schema:

{
  "contact": {
    "fullName": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "linkedin": "string (full https URL or empty string)",
    "github": "string (full https URL or empty string)"
  },
  "tracks": {
    "devops": {
      "headline": "concise role headline emphasizing DevOps/Infra if applicable",
      "summary": "2-3 sentence summary strictly from verified PDF facts"
    },
    "fullstack": {
      "headline": "concise role headline emphasizing Full-Stack/Software Engineering",
      "summary": "2-3 sentence summary strictly from verified PDF facts"
    },
    "backend": {
      "headline": "concise role headline emphasizing Backend Engineering",
      "summary": "2-3 sentence summary strictly from verified PDF facts"
    },
    "frontend": {
      "headline": "concise role headline emphasizing Frontend Engineering",
      "summary": "2-3 sentence summary strictly from verified PDF facts"
    }
  },
  "skills": {
    "devopsAndInfra": ["string"],
    "languages": ["string"],
    "backendAndData": ["string"],
    "frontend": ["string"]
  },
  "experience": [
    {
      "title": "string",
      "company": "string",
      "period": "string",
      "bullets": [
        { "text": "string", "tags": ["devops" | "fullstack" | "backend" | "frontend"] }
      ]
    }
  ],
  "projects": [
    {
      "name": "string",
      "tech": ["string"],
      "bullets": [
        { "text": "string", "tags": ["devops" | "fullstack" | "backend" | "frontend"] }
      ]
    }
  ],
  "education": [
    {
      "degree": "string",
      "institution": "string",
      "period": "string"
    }
  ],
  "languages": ["string"]
}

Return ONLY valid JSON.`;

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  inline_data: {
                    mime_type: "application/pdf",
                    data: buf.toString("base64"),
                  },
                },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(60_000),
      },
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => "");
      console.error("Gemini parse-resume error:", geminiRes.status, errText);
      const userMessage =
        geminiRes.status === 400 || geminiRes.status === 401 || geminiRes.status === 403
          ? "Gemini API rejected your API key. Please verify your key in Settings."
          : geminiRes.status === 429
            ? "Gemini API rate limit reached. Please wait a minute and try again."
            : "Gemini could not process that PDF right now. Please try again shortly.";
      return NextResponse.json({ error: userMessage }, { status: 502 });
    }

    const json = await geminiRes.json();
    const rawText = (json?.candidates?.[0]?.content?.parts || [])
      .map((p: { text?: string }) => p.text || "")
      .join("\n")
      .trim();

    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsedResume: unknown;
    try {
      parsedResume = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        {
          error:
            "Gemini returned an unreadable response for this PDF. Try another PDF or paste JSON directly.",
        },
        { status: 422 },
      );
    }

    const contactFullName =
      parsedResume &&
      typeof parsedResume === "object" &&
      !Array.isArray(parsedResume)
        ? (parsedResume as { contact?: { fullName?: unknown } }).contact
            ?.fullName
        : null;

    if (typeof contactFullName !== "string" || !contactFullName.trim()) {
      return NextResponse.json(
        {
          error:
            "Could not extract structured resume fields from this PDF. Try another PDF or paste JSON directly.",
        },
        { status: 422 },
      );
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        masterResume: parsedResume as Prisma.InputJsonValue,
      },
    });

    revalidateTag(settingsTag(session.user.id));
    revalidatePath("/settings");
    return NextResponse.json({
      success: true,
      masterResume: parsedResume,
    });
  } catch (err) {
    console.error("PDF resume parse error:", err);
    return NextResponse.json(
      { error: "Failed to parse resume PDF. Please try again." },
      { status: 500 },
    );
  }
}
