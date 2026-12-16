export type SupportedAts = "greenhouse" | "lever" | "ashby";

export function detectSupportedAts(url?: string | null): SupportedAts | null {
  if (!url) return null;
  try {
    const { hostname } = new URL(url.trim());
    const h = hostname.toLowerCase();
    if (h.includes("greenhouse.io")) return "greenhouse";
    if (h.includes("lever.co")) return "lever";
    if (h.includes("ashbyhq.com")) return "ashby";
    return null;
  } catch {
    return null;
  }
}

export function getAtsDisplayName(ats: SupportedAts): string {
  switch (ats) {
    case "greenhouse":
      return "Greenhouse";
    case "lever":
      return "Lever";
    case "ashby":
      return "Ashby";
  }
}
