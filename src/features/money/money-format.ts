export function formatExactAmount(amountMinor: number, locale?: string) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function formatCurrencyAmount(
  amountMinor: number,
  currency: string | null | undefined,
  locale?: string,
) {
  if (!currency) return formatExactAmount(amountMinor, locale);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function formatAmountParts(amountMinor: number) {
  const parts = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(amountMinor / 100);
  return {
    whole: parts
      .filter((part) => part.type !== "fraction" && part.type !== "decimal")
      .map((part) => part.value)
      .join(""),
    fraction: parts.find((part) => part.type === "fraction")?.value ?? "00",
    decimalSeparator:
      parts.find((part) => part.type === "decimal")?.value ?? ".",
  };
}

export function formatCompactAmount(amountMinor: number) {
  const amount = amountMinor / 100;

  if (Math.abs(amount) < 1_000) {
    return new Intl.NumberFormat(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }

  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    compactDisplay: "short",
    maximumFractionDigits: 1,
  }).format(amount);
}
