import { describe, expect, it } from "vitest";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  formatSalary,
  normalizeCurrency,
} from "../currency";

describe("currency utilities", () => {
  it("normalizes supported currencies case-insensitively and trims whitespace", () => {
    expect(normalizeCurrency("usd")).toBe("USD");
    expect(normalizeCurrency("  eur  ")).toBe("EUR");
    expect(normalizeCurrency("GBP")).toBe("GBP");
    expect(normalizeCurrency("ils")).toBe("ILS");
  });

  it("falls back to ILS for unsupported, empty, or nullish values", () => {
    expect(normalizeCurrency(undefined)).toBe("ILS");
    expect(normalizeCurrency(null)).toBe("ILS");
    expect(normalizeCurrency("")).toBe("ILS");
    expect(normalizeCurrency("JPY")).toBe("ILS");
  });

  it("formats salary with the right symbol and rounding", () => {
    expect(formatSalary(25000, "ILS")).toBe("₪25,000");
    expect(formatSalary(120000.6, "usd")).toBe("$120,001");
    expect(formatSalary(85000.4, "EUR")).toBe("€85,000");
    expect(formatSalary(70000, "GBP")).toBe("£70,000");
    expect(formatSalary(18000)).toBe("₪18,000");
  });

  it("defines metadata for every supported currency", () => {
    for (const code of SUPPORTED_CURRENCIES) {
      expect(CURRENCY_META[code]).toBeDefined();
      expect(CURRENCY_META[code].symbol.length).toBeGreaterThan(0);
    }
  });
});
