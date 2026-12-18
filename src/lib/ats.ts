export type SupportedAts = "greenhouse" | "lever" | "ashby";

function isDomainOrSubdomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function detectSupportedAts(url?: string | null): SupportedAts | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const h = parsed.hostname.toLowerCase();
    if (isDomainOrSubdomain(h, "greenhouse.io")) return "greenhouse";
    if (isDomainOrSubdomain(h, "lever.co")) return "lever";
    if (isDomainOrSubdomain(h, "ashbyhq.com")) return "ashby";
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
