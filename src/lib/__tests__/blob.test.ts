import { isVercelBlobUrl } from "@/lib/blob";
import { describe, expect, it } from "vitest";

describe("isVercelBlobUrl", () => {
  it("recognizes valid https Vercel Blob URLs", () => {
    expect(
      isVercelBlobUrl(
        "https://abc123.public.blob.vercel-storage.com/resumes/cv.pdf",
      ),
    ).toBe(true);
  });

  it("rejects non-blob, http, or invalid URLs", () => {
    expect(isVercelBlobUrl("https://example.com/resume.pdf")).toBe(false);
    expect(
      isVercelBlobUrl("http://abc123.public.blob.vercel-storage.com/cv.pdf"),
    ).toBe(false);
    expect(isVercelBlobUrl("not-a-url")).toBe(false);
    expect(isVercelBlobUrl(null)).toBe(false);
  });
});
