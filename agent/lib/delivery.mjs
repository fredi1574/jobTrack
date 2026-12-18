import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fetchJobTrackJson, slugify } from "./http.mjs";

export async function uploadPdfToVercelBlob(pdfPath, blobToken) {
  if (!blobToken) return null;
  try {
    const { put } = await import("@vercel/blob");
    const fileBuffer = fs.readFileSync(pdfPath);
    const filename = `resumes/${crypto.randomUUID()}-${path.basename(pdfPath)}`;
    const blob = await put(filename, fileBuffer, {
      access: "public",
      contentType: "application/pdf",
      token: blobToken,
    });
    return blob.url;
  } catch (err) {
    console.warn("Vercel Blob upload skipped/failed:", err.message);
    return null;
  }
}

export async function deletePdfFromVercelBlob(resumeUrl, blobToken) {
  if (!resumeUrl || !blobToken) return;
  try {
    const { del } = await import("@vercel/blob");
    await del(resumeUrl, { token: blobToken });
  } catch (err) {
    console.warn(
      "Vercel Blob cleanup skipped/failed:",
      err instanceof Error ? err.message : String(err),
    );
  }
}

export function generateTailoredPdf(
  job,
  resumePreferences,
  masterPathOverride = null,
  filePrefix = "",
) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safePrefix = filePrefix ? `${slugify(filePrefix)}_` : "";
  const titleHash = crypto
    .createHash("sha256")
    .update(`${job.url || ""}|${job.company || ""}|${job.position || ""}`)
    .digest("hex")
    .slice(0, 8);
  const fileName = `${dateStamp}_${safePrefix}${slugify(job.company)}_${slugify(job.position)}_${titleHash}.pdf`;
  const outPath = path.resolve(process.cwd(), "agent/resumes", fileName);

  const cmdArgs = [
    path.resolve(process.cwd(), "agent/render-resume.mjs"),
    "--track",
    job.track,
    "--out",
    outPath,
  ];
  if (masterPathOverride) {
    cmdArgs.push("--master", masterPathOverride);
  }

  const overridePayload = {};
  if (resumePreferences.aiSummaryTailoring && job.tailoredSummary) {
    overridePayload.summary = job.tailoredSummary;
  }
  if (resumePreferences.customHeadline) {
    overridePayload.headline = resumePreferences.customHeadline;
  }
  if (resumePreferences.highlightedSkills.length > 0) {
    overridePayload.highlightedSkills = resumePreferences.highlightedSkills;
  }

  let tmpOverride = null;
  if (Object.keys(overridePayload).length > 0) {
    tmpOverride = path.join(
      os.tmpdir(),
      `jobtrack-override-${crypto.randomUUID()}.json`,
    );
    fs.writeFileSync(
      tmpOverride,
      JSON.stringify(overridePayload, null, 2),
      "utf8",
    );
    cmdArgs.push("--override", tmpOverride);
  }

  try {
    execFileSync(process.execPath, cmdArgs, { stdio: "pipe" });
  } finally {
    if (tmpOverride && fs.existsSync(tmpOverride)) {
      fs.unlinkSync(tmpOverride);
    }
  }

  return { outPath, fileName };
}

export async function logApplicationToJobTrack(
  { baseUrl, apiKey },
  job,
  resumeUrl,
  resumeFileName,
) {
  const notesLines = [
    `[Agent Match Score: ${job.fitScore}/100 | Track: ${job.track.toUpperCase()}]`,
    job.whyFit,
    resumeFileName ? `Tailored Resume: ${resumeFileName}` : "",
  ].filter(Boolean);

  return fetchJobTrackJson(`${baseUrl}/api/v1/applications`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      company: job.company,
      position: job.position,
      location: job.location,
      status: "To Apply",
      url: job.url,
      resumeUrl: resumeUrl || null,
      jobSource: job.jobSource || "AI Agent",
      notes: notesLines.join("\n"),
      skipIfDuplicate: true,
      notify: false,
    }),
  });
}

export async function sendJobAlertNotifications({ baseUrl, apiKey }, createdJobs) {
  if (!apiKey || createdJobs.length === 0) return;
  for (const job of createdJobs) {
    const details = [
      `📍 ${job.location}`,
      `🎯 Match: ${job.fitScore}/100 (${String(job.track || "fullstack").toUpperCase()})`,
    ];
    if (job.whyFit) {
      details.push("", job.whyFit);
    }

    await fetchJobTrackJson(`${baseUrl}/api/v1/notify`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: `${job.company} — ${job.position}`,
        message: details.join("\n"),
        applicationId: job.applicationId || null,
        jobUrl: job.url || null,
        resumeUrl: job.resumeUrl || null,
      }),
    });
  }
}

export async function sendEmptyRunNotification(
  { baseUrl, apiKey },
  { totalRaw, freshCount, minFitScore },
) {
  if (!apiKey) return;
  await fetchJobTrackJson(`${baseUrl}/api/v1/notify`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: "JobTrack Check Complete — 0 new matches",
      message: `Checked ${totalRaw} openings (${freshCount} new after deduplication) with minimum score ${minFitScore}/100.\nNo new high-fit roles matched this run.`,
    }),
  });
}

export async function sendRunnerEmptyRunNotification(
  { baseUrl, runnerSecret },
  userId,
  { totalRaw, freshCount, minFitScore },
) {
  if (!runnerSecret || !userId) return;
  await fetchJobTrackJson(`${baseUrl}/api/v1/runner/notify-empty`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${runnerSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      totalRaw,
      freshCount,
      minFitScore,
    }),
  });
}

export async function sendRunnerErrorNotification(
  { baseUrl, runnerSecret },
  userId,
  errorMessage,
) {
  if (!runnerSecret || !userId) return;
  try {
    await fetchJobTrackJson(`${baseUrl}/api/v1/runner/notify-error`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${runnerSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId,
        errorMessage: String(errorMessage || "Unknown error").slice(0, 2000),
      }),
    });
  } catch (notifyErr) {
    console.warn(
      `[JobTrack Agent] Could not send error notification for ${userId}:`,
      notifyErr instanceof Error ? notifyErr.message : String(notifyErr),
    );
  }
}

export async function dispatchRunnerJob(
  { baseUrl, runnerSecret },
  userId,
  job,
  resumeUrl,
  resumeFileName,
) {
  const notesLines = [
    `[Agent Match Score: ${job.fitScore}/100 | Track: ${job.track.toUpperCase()}]`,
    job.whyFit,
    resumeFileName ? `Tailored Resume: ${resumeFileName}` : "",
  ].filter(Boolean);

  return fetchJobTrackJson(`${baseUrl}/api/v1/runner/dispatch-job`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${runnerSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      company: job.company,
      position: job.position,
      location: job.location,
      url: job.url,
      resumeUrl: resumeUrl || null,
      jobSource: job.jobSource || "AI Agent",
      notes: notesLines.join("\n"),
      fitScore: job.fitScore,
      track: job.track,
      whyFit: job.whyFit || "",
      notify: true,
    }),
  });
}

export async function recordRunnerAgentRun(
  { baseUrl, runnerSecret },
  payload,
) {
  if (!runnerSecret || !payload?.userId) return;
  try {
    await fetchJobTrackJson(`${baseUrl}/api/v1/runner/record-run`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${runnerSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn(
      `[JobTrack Agent] Could not record agent run for ${payload.userId}:`,
      err instanceof Error ? err.message : String(err),
    );
  }
}
