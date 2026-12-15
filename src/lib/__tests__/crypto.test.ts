import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("crypto helpers", () => {
  const originalKey = process.env.APP_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.APP_ENCRYPTION_KEY = "unit-test-secret-key-for-aes-256-gcm";
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.APP_ENCRYPTION_KEY;
    } else {
      process.env.APP_ENCRYPTION_KEY = originalKey;
    }
  });

  it("encrypts and decrypts secrets round-trip with unique IVs", () => {
    const secret = "AIzaSyTestKey1234567890";
    const c1 = encryptSecret(secret);
    const c2 = encryptSecret(secret);

    expect(c1).not.toBe(c2);
    expect(decryptSecret(c1)).toBe(secret);
    expect(decryptSecret(c2)).toBe(secret);
  });

  it("returns null for tampered or malformed ciphertext", () => {
    const ciphertext = encryptSecret("my-secret");
    const parts = ciphertext.split(":");
    parts[2] = Buffer.from("tampered").toString("base64");

    expect(decryptSecret(parts.join(":"))).toBeNull();
    expect(decryptSecret("not-valid-format")).toBeNull();
  });

  it("masks API keys safely", () => {
    expect(maskApiKey("short")).toBe("••••••••");
    expect(maskApiKey("AIzaSy1234567890ABCD")).toBe("AIza••••••••ABCD");
  });
});
