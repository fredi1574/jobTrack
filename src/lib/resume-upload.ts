import "server-only";

import { put } from "@vercel/blob";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export interface ValidatedResumeFile {
  buffer: Buffer;
  contentType: string;
  extension: ".pdf" | ".doc" | ".docx";
  safeBaseName: string;
}

export function detectResumeFileFormat(
  buffer: Buffer,
  fileName: string,
): { contentType: string; extension: ".pdf" | ".doc" | ".docx" } | null {
  const lowerName = fileName.toLowerCase();

  // PDF: "%PDF-"
  if (
    lowerName.endsWith(".pdf") &&
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString("ascii") === "%PDF-"
  ) {
    return { contentType: "application/pdf", extension: ".pdf" };
  }

  // DOCX (ZIP container): PK\x03\x04
  if (
    lowerName.endsWith(".docx") &&
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return {
      contentType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: ".docx",
    };
  }

  // Legacy DOC (OLE2 Compound File): D0 CF 11 E0 A1 B1 1A E1
  if (
    lowerName.endsWith(".doc") &&
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 &&
    buffer[5] === 0xb1 &&
    buffer[6] === 0x1a &&
    buffer[7] === 0xe1
  ) {
    return { contentType: "application/msword", extension: ".doc" };
  }

  return null;
}

export async function validateAndReadResumeFile(
  file: File | null,
): Promise<{ file: ValidatedResumeFile | null; error: string | null }> {
  if (!file || file.size === 0) return { file: null, error: null };
  if (file.size > MAX_RESUME_BYTES) {
    return { file: null, error: "Resume must be less than 5MB." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const format = detectResumeFileFormat(buffer, file.name);
  if (!format) {
    return {
      file: null,
      error: "Resume must be a valid PDF or Word (.doc, .docx) document.",
    };
  }

  const baseName = file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 80);

  return {
    file: {
      buffer,
      contentType: format.contentType,
      extension: format.extension,
      safeBaseName: baseName || "resume",
    },
    error: null,
  };
}

export async function uploadResumeBlob(
  file: ValidatedResumeFile,
): Promise<string> {
  const uniqueFilename = `resumes/${crypto.randomUUID()}-${file.safeBaseName}${file.extension}`;
  const blob = await put(uniqueFilename, file.buffer, {
    access: "public",
    contentType: file.contentType,
  });
  return blob.url;
}
