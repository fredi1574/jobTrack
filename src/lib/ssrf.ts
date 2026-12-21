import "server-only";

import dns from "node:dns/promises";
import net from "node:net";

const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 2 * 1024 * 1024; // 2 MB cap to prevent OOM

export function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((p) => Number.parseInt(p, 10));
  if (
    parts.length !== 4 ||
    parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // multicast & reserved
  return false;
}

export function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  const version = net.isIP(ip);
  if (version === 4) {
    return isPrivateIpv4(ip);
  }
  if (version === 6) {
    if (ip === "::" || ip === "::1" || /^0(:0)*:0?1?$/.test(ip)) return true;
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (ip.startsWith("::ffff:")) {
      const suffix = ip.slice("::ffff:".length);
      if (net.isIP(suffix) === 4) {
        return isPrivateIpv4(suffix);
      }
      const hexParts = suffix.split(":");
      if (hexParts.length === 2) {
        const hi = Number.parseInt(hexParts[0], 16);
        const lo = Number.parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
          return isPrivateIpv4(ipv4);
        }
      }
      return true;
    }
    const firstHextet = Number.parseInt(ip.split(":")[0] || "0", 16);
    if (Number.isNaN(firstHextet)) return true;
    if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 (ULA)
    if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 (link-local)
    if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 (multicast)
    return false;
  }
  return true;
}

export async function validateSafeExternalUrl(
  raw: string,
): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return null;
  }

  const bareHost = host.replace(/^\[|\]$/g, "");
  if (net.isIP(bareHost)) {
    return isPrivateIp(bareHost) ? null : parsed;
  }

  try {
    const records = await dns.lookup(bareHost, { all: true, verbatim: true });
    if (!records || records.length === 0) return null;
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

async function readTextWithLimit(
  res: Response,
  maxBytes: number,
): Promise<string> {
  if (!res.body) {
    return (await res.text()).slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > maxBytes) {
        chunks.push(value.subarray(0, maxBytes - total));
        total = maxBytes;
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total).toString("utf8");
}

export type SafeFetchResult =
  | { ok: true; html: string; finalUrl: URL }
  | { ok: false; status: number; error: string; outcome: string };

export async function fetchExternalHtmlSafely(
  initialUrl: URL,
): Promise<SafeFetchResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  let currentUrl = initialUrl;

  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      res = await fetch(currentUrl.toString(), {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; JobTrackBot/1.0; +https://jobtrack.app)",
          Accept: "text/html,application/xhtml+xml",
        },
        redirect: "manual",
      });

      if (res.status >= 300 && res.status < 400) {
        const locationHeader = res.headers.get("location");
        if (!locationHeader || hop === MAX_REDIRECTS) {
          return {
            ok: false,
            status: 422,
            error: "Too many redirects while fetching job page.",
            outcome: "redirect_error",
          };
        }
        let nextCandidate: string;
        try {
          nextCandidate = new URL(locationHeader, currentUrl).toString();
        } catch {
          return {
            ok: false,
            status: 400,
            error: "Job page redirected to an invalid URL.",
            outcome: "invalid_redirect",
          };
        }
        const validatedNext = await validateSafeExternalUrl(nextCandidate);
        if (!validatedNext) {
          return {
            ok: false,
            status: 400,
            error: "Job page redirected to a disallowed address.",
            outcome: "blocked_redirect",
          };
        }
        currentUrl = validatedNext;
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      return {
        ok: false,
        status: 422,
        error: `Could not fetch job page (HTTP ${res?.status ?? "unknown"}). Some sites block automated fetching — you can still fill the fields manually.`,
        outcome: "fetch_error",
      };
    }

    const html = await readTextWithLimit(res, MAX_HTML_BYTES);
    return { ok: true, html, finalUrl: currentUrl };
  } finally {
    clearTimeout(timeout);
  }
}
