export const SUPPORTED_CURRENCIES = ["ILS", "USD", "EUR", "GBP"] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; label: string; locale: string }
> = {
  ILS: { symbol: "₪", label: "ILS (₪) — Israeli Shekel", locale: "en-IL" },
  USD: { symbol: "$", label: "USD ($) — US Dollar", locale: "en-US" },
  EUR: { symbol: "€", label: "EUR (€) — Euro", locale: "en-IE" },
  GBP: { symbol: "£", label: "GBP (£) — British Pound", locale: "en-GB" },
};

export function normalizeCurrency(raw?: string | null): CurrencyCode {
  const upper = raw?.trim().toUpperCase();
  if (upper && SUPPORTED_CURRENCIES.includes(upper as CurrencyCode)) {
    return upper as CurrencyCode;
  }
  return "ILS";
}

export function formatSalary(
  amount: number,
  currency?: string | null,
): string {
  const code = normalizeCurrency(currency);
  const { symbol, locale } = CURRENCY_META[code];
  return `${symbol}${Math.round(amount).toLocaleString(locale)}`;
}
