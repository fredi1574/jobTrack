import "server-only";

import { del } from "@vercel/blob";

/**
 * Returns true if the URL points to a Vercel Blob store object.
 */
export function isVercelBlobUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.endsWith(".blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

/**
 * Safely deletes a Vercel Blob object. Ignores non-Blob URLs (e.g. external
 * links imported via CSV) and swallows deletion errors so DB mutations are
 * never blocked by already-deleted or unreachable blobs.
 */
export async function safeDeleteBlob(
  url: string | null | undefined,
): Promise<void> {
  if (!url || !isVercelBlobUrl(url)) return;
  try {
    await del(url);
  } catch (error) {
    console.error("Failed to delete Vercel Blob file:", error);
  }
}
