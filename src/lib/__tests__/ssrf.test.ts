import { isPrivateIp, isPrivateIpv4, validateSafeExternalUrl } from "@/lib/ssrf";
import { describe, expect, it } from "vitest";

describe("SSRF IP and URL validators", () => {
  it("identifies private and reserved IPv4 addresses", () => {
    expect(isPrivateIpv4("127.0.0.1")).toBe(true);
    expect(isPrivateIpv4("10.0.0.1")).toBe(true);
    expect(isPrivateIpv4("172.16.5.1")).toBe(true);
    expect(isPrivateIpv4("192.168.1.1")).toBe(true);
    expect(isPrivateIpv4("169.254.169.254")).toBe(true);
    expect(isPrivateIpv4("100.64.0.1")).toBe(true);
    expect(isPrivateIpv4("224.0.0.1")).toBe(true);
    expect(isPrivateIpv4("not-an-ip")).toBe(true);

    expect(isPrivateIpv4("8.8.8.8")).toBe(false);
    expect(isPrivateIpv4("1.1.1.1")).toBe(false);
    expect(isPrivateIpv4("172.32.0.1")).toBe(false);
  });

  it("identifies private IPv6 and IPv4-mapped IPv6 addresses", () => {
    expect(isPrivateIp("::1")).toBe(true);
    expect(isPrivateIp("::")).toBe(true);
    expect(isPrivateIp("fe80::1")).toBe(true);
    expect(isPrivateIp("fc00::1")).toBe(true);
    expect(isPrivateIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateIp("::ffff:7f00:1")).toBe(true);
    expect(isPrivateIp("::ffff:169.254.169.254")).toBe(true);

    expect(isPrivateIp("2606:4700:4700::1111")).toBe(false);
    expect(isPrivateIp("::ffff:8.8.8.8")).toBe(false);
  });

  it("rejects non-http(s), localhost, and private IP URLs", async () => {
    expect(await validateSafeExternalUrl("file:///etc/passwd")).toBeNull();
    expect(await validateSafeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(await validateSafeExternalUrl("http://localhost:3000")).toBeNull();
    expect(await validateSafeExternalUrl("http://app.local/jobs")).toBeNull();
    expect(await validateSafeExternalUrl("http://127.0.0.1/admin")).toBeNull();
    expect(
      await validateSafeExternalUrl("http://169.254.169.254/latest/meta-data"),
    ).toBeNull();
    expect(await validateSafeExternalUrl("http://[::1]/secret")).toBeNull();

    const validIpUrl = await validateSafeExternalUrl("https://1.1.1.1/job");
    expect(validIpUrl?.hostname).toBe("1.1.1.1");
  });
});
