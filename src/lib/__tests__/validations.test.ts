import {
  applicationFormSchema,
  contactSchema,
  formatZodFieldErrors,
  registerSchema,
} from "@/lib/validations";
import { describe, expect, it } from "vitest";

describe("applicationFormSchema", () => {
  it("parses a valid application with formatted salary", () => {
    const res = applicationFormSchema.safeParse({
      company: "  Wix  ",
      position: "Frontend Engineer",
      location: "Tel Aviv",
      status: "Applied",
      url: "https://wix.com/jobs/1",
      appliedAt: "2026-05-10",
      salary: "₪22,000",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.company).toBe("Wix");
      expect(res.data.salary).toBe(22000);
      expect(res.data.appliedAt.toISOString()).toBe("2026-05-10T00:00:00.000Z");
    }
  });

  it("rejects negative, zero, non-numeric, or INT4-overflow salaries and accepts EUR/GBP symbols", () => {
    for (const bad of ["0", "-5000", "abc", "15.5", "3000000000"]) {
      const res = applicationFormSchema.safeParse({
        company: "Acme",
        position: "Dev",
        location: "Remote",
        status: "Applied",
        salary: bad,
      });
      expect(res.success).toBe(false);
    }

    const eur = applicationFormSchema.safeParse({
      company: "Acme",
      position: "Dev",
      location: "Berlin",
      status: "Applied",
      salary: "€85,000",
    });
    expect(eur.success).toBe(true);
    if (eur.success) expect(eur.data.salary).toBe(85000);
  });

  it("rejects invalid statuses and invalid calendar dates", () => {
    const res = applicationFormSchema.safeParse({
      company: "Acme",
      position: "Dev",
      location: "Remote",
      status: "Hired",
      appliedAt: "2026-02-31",
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      const fieldErrors = formatZodFieldErrors(res.error);
      expect(fieldErrors.status).toBeDefined();
      expect(fieldErrors.appliedAt).toBeDefined();
    }
  });
});

describe("contactSchema", () => {
  it("allows empty optional fields and validates email when provided", () => {
    expect(
      contactSchema.safeParse({ name: "Dana", email: "", phone: "" }).success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({ name: "Dana", email: "not-an-email" }).success,
    ).toBe(false);
  });
});

describe("registerSchema", () => {
  it("normalizes email to lowercase and enforces password length", () => {
    const ok = registerSchema.safeParse({
      name: "Fredi",
      email: "  TEST@Example.COM ",
      password: "securePassword123",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("test@example.com");
    }

    const tooShort = registerSchema.safeParse({
      email: "test@example.com",
      password: "short",
    });
    expect(tooShort.success).toBe(false);
  });
});
