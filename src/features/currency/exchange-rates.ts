import AsyncStorage from "@react-native-async-storage/async-storage";
import { appConfigs } from "@/appConfigs";

export const SUPPORTED_CURRENCIES = [
  "EGP",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SAR",
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export type ExchangeRateMatrix = Record<
  SupportedCurrency,
  Record<SupportedCurrency, number>
>;

export type CachedExchangeRates = {
  rates: ExchangeRateMatrix;
  lastSyncedAt: string;
};

const STORAGE_KEY = "stash.exchange-rates.v1";
const EXCHANGE_RATES_URL = "https://api.frankfurter.dev/v2/rates?base=USD";
export const RATE_SYNC_INTERVAL_HOURS =
  appConfigs.exchangeRateSyncIntervalHours;
export const RATE_SYNC_INTERVAL_MS =
  RATE_SYNC_INTERVAL_HOURS * 60 * 60 * 1000;

export function isSupportedCurrency(value: string): value is SupportedCurrency {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

function isCompleteRateMatrix(value: unknown): value is ExchangeRateMatrix {
  if (!value || typeof value !== "object") return false;
  const matrix = value as Record<string, unknown>;

  return SUPPORTED_CURRENCIES.every((from) => {
    const row = matrix[from];
    if (!row || typeof row !== "object") return false;
    const rates = row as Record<string, unknown>;

    return SUPPORTED_CURRENCIES.every((to) => {
      const rate = rates[to];
      return typeof rate === "number" && Number.isFinite(rate) && rate > 0;
    });
  });
}

function buildRateMatrix(
  usdToCurrency: Record<SupportedCurrency, number>,
): ExchangeRateMatrix {
  const matrix = {} as ExchangeRateMatrix;

  for (const from of SUPPORTED_CURRENCIES) {
    const row = {} as Record<SupportedCurrency, number>;
    for (const to of SUPPORTED_CURRENCIES) {
      row[to] =
        from === to ? 1 : usdToCurrency[to] / usdToCurrency[from];
    }
    matrix[from] = row;
  }

  return matrix;
}

export async function fetchExchangeRateMatrix() {
  const response = await fetch(EXCHANGE_RATES_URL, {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(
      `Could not fetch exchange rates (${response.status})`,
    );
  }

  const payload: unknown = await response.json();
  const usdRates: Partial<Record<SupportedCurrency, number>> = { USD: 1 };

  if (Array.isArray(payload)) {
    for (const item of payload as unknown[]) {
      if (!item || typeof item !== "object") continue;
      const record = item as { quote?: unknown; rate?: unknown };
      if (
        typeof record.quote !== "string" ||
        !isSupportedCurrency(record.quote) ||
        record.quote === "USD"
      ) {
        continue;
      }
      if (
        typeof record.rate === "number" &&
        Number.isFinite(record.rate) &&
        record.rate > 0
      ) {
        usdRates[record.quote] = record.rate;
      }
    }
  } else if (payload && typeof payload === "object") {
    const rates = (payload as { rates?: unknown }).rates;
    if (rates && typeof rates === "object") {
      for (const currency of SUPPORTED_CURRENCIES) {
        if (currency === "USD") continue;
        const rate = (rates as Record<string, unknown>)[currency];
        if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
          usdRates[currency] = rate;
        }
      }
    }
  }

  const completeUsdRates = {} as Record<SupportedCurrency, number>;
  for (const currency of SUPPORTED_CURRENCIES) {
    const rate = currency === "USD" ? 1 : usdRates[currency];
    if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
      throw new Error(
        `Exchange rate service did not return a rate for ${currency}`,
      );
    }
    completeUsdRates[currency] = rate;
  }

  return buildRateMatrix(completeUsdRates);
}

export async function loadCachedExchangeRates(): Promise<CachedExchangeRates | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;

    const record = parsed as {
      rates?: unknown;
      lastSyncedAt?: unknown;
    };
    if (
      typeof record.lastSyncedAt !== "string" ||
      !Number.isFinite(Date.parse(record.lastSyncedAt)) ||
      !isCompleteRateMatrix(record.rates)
    ) {
      return null;
    }

    return {
      rates: record.rates,
      lastSyncedAt: record.lastSyncedAt,
    };
  } catch {
    return null;
  }
}

async function saveCachedExchangeRates(cached: CachedExchangeRates) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
}

export async function syncExchangeRates(): Promise<CachedExchangeRates> {
  const rates = await fetchExchangeRateMatrix();
  const cached: CachedExchangeRates = {
    rates,
    lastSyncedAt: new Date().toISOString(),
  };
  await saveCachedExchangeRates(cached);
  return cached;
}

export function isRateCacheStale(
  lastSyncedAt: string | null | undefined,
  now = Date.now(),
) {
  if (!lastSyncedAt) return true;
  const syncedAt = Date.parse(lastSyncedAt);
  if (!Number.isFinite(syncedAt)) return true;
  return now - syncedAt > RATE_SYNC_INTERVAL_MS;
}

export function convertMinorAmountWithRates(
  amountMinor: number,
  from: string,
  to: string,
  rates: ExchangeRateMatrix | null | undefined,
) {
  if (from === to) return amountMinor;
  if (!rates) {
    throw new Error("Exchange rates are not available yet");
  }

  if (!isSupportedCurrency(from) || !isSupportedCurrency(to)) {
    throw new Error(`Unsupported currency conversion: ${from} to ${to}`);
  }

  const rate = rates[from][to];
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error(`No cached exchange rate for ${from} to ${to}`);
  }

  return Math.round(amountMinor * rate);
}

export function formatExchangeRate(rate: number) {
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  }).format(rate);
}
