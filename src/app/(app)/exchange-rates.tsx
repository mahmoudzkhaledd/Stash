import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  RATE_SYNC_INTERVAL_HOURS,
  SUPPORTED_CURRENCIES,
  formatExchangeRate,
  isRateCacheStale,
  type SupportedCurrency,
} from "@/features/currency/exchange-rates";
import { useExchangeRates } from "@/providers/ExchangeRateProvider";
import { useToast } from "@/providers/ToastProvider";
import { useAppPalette } from "@/theme/use-app-palette";

const CURRENCY_META: Record<
  SupportedCurrency,
  { name: string; flag: string; symbol: string }
> = {
  EGP: { name: "Egyptian Pound", flag: "🇪🇬", symbol: "E£" },
  USD: { name: "US Dollar", flag: "🇺🇸", symbol: "$" },
  EUR: { name: "Euro", flag: "🇪🇺", symbol: "€" },
  GBP: { name: "British Pound", flag: "🇬🇧", symbol: "£" },
  AED: { name: "UAE Dirham", flag: "🇦🇪", symbol: "د.إ" },
  SAR: { name: "Saudi Riyal", flag: "🇸🇦", symbol: "﷼" },
};

function formatSyncTimestamp(value: string | null) {
  if (!value) return "Never synced";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never synced";

  const day = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const time = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} · ${time}`;
}

function formatSyncAge(value: string | null) {
  if (!value) return null;
  const syncedAt = Date.parse(value);
  if (!Number.isFinite(syncedAt)) return null;

  const diffMs = Math.max(0, Date.now() - syncedAt);
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const syncIntervalLabel = `${RATE_SYNC_INTERVAL_HOURS} ${
  Number(RATE_SYNC_INTERVAL_HOURS) === 1 ? "hour" : "hours"
}`;

export default function ExchangeRatesScreen() {
  const colors = useAppPalette();
  const { showToast } = useToast();
  const {
    rates,
    lastSyncedAt,
    isInitializing,
    isSyncing,
    syncError,
    syncRates,
    reloadCachedRates,
  } = useExchangeRates();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await reloadCachedRates();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSync = async () => {
    const success = await syncRates();
    showToast(
      success ? "Exchange rates synced" : "Could not sync exchange rates",
      success ? "success" : "error",
    );
  };

  const isStale = isRateCacheStale(lastSyncedAt);

  const statusLabel = isSyncing
    ? "Syncing…"
    : isInitializing
      ? "Loading…"
      : syncError
        ? "Sync failed"
        : !rates
          ? "Not synced"
          : isStale
            ? "Needs sync"
            : "Up to date";

  const statusTone = isSyncing
    ? "text-stash-light-primary dark:text-stash-dark-primary"
    : syncError
      ? "text-stash-light-danger dark:text-stash-dark-danger"
      : !rates || isStale
        ? "text-stash-light-secondary dark:text-stash-dark-secondary"
        : "text-stash-light-primary dark:text-stash-dark-primary";

  const statusColor = isSyncing
    ? colors.primary
    : syncError
      ? colors.danger
      : !rates || isStale
        ? colors.secondaryText
        : colors.primary;

  return (
    <LinearGradient
      colors={[colors.gradientStart, colors.gradientEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["bottom"]} className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerClassName="px-5 pb-12 pt-4"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void handleRefresh()}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor={colors.surface}
            />
          }
        >
          <View className="pt-1">
            <View className="flex-row items-start gap-3">
              <View className="h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-stash-light-accent dark:bg-stash-dark-accent">
                <SymbolView
                  name={{
                    ios: "arrow.triangle.2.circlepath",
                    android: "sync",
                    web: "sync",
                  }}
                  tintColor={colors.accentText}
                  size={26}
                  style={{ width: 26, height: 26 }}
                />
              </View>
              <View className="min-w-0 flex-1">
                <AppText
                  variant="caption"
                  className="text-xs uppercase tracking-wide text-stash-light-secondary dark:text-stash-dark-secondary"
                >
                  Last successful sync
                </AppText>
                <AppText
                  variant="headline"
                  className="mt-1.5 text-lg leading-6 text-stash-light-text dark:text-stash-dark-text"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.55}
                >
                  {formatSyncTimestamp(lastSyncedAt)}
                </AppText>
                <View className="mt-3 flex-row flex-wrap items-center gap-2">
                  <View
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: statusColor }}
                  />
                  <AppText
                    variant="title"
                    className={`shrink text-xs ${statusTone}`}
                    numberOfLines={1}
                  >
                    {statusLabel}
                  </AppText>
                  {lastSyncedAt ? (
                    <AppText
                      className="shrink text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                      numberOfLines={1}
                    >
                      · {formatSyncAge(lastSyncedAt)}
                    </AppText>
                  ) : null}
                </View>
              </View>
            </View>

            <View className="mt-5 flex-row items-start gap-2">
              <SymbolView
                name={{
                  ios: "clock.arrow.circlepath",
                  android: "schedule",
                  web: "schedule",
                }}
                tintColor={colors.secondaryText}
                size={16}
                style={{ width: 16, height: 16, marginTop: 1 }}
              />
              <AppText className="min-w-0 flex-1 text-xs leading-4 text-stash-light-secondary dark:text-stash-dark-secondary">
                {lastSyncedAt
                  ? `Rates sync automatically after ${syncIntervalLabel}.`
                  : `Sync exchange rates to start converting between wallets.`}
              </AppText>
            </View>

            {lastSyncedAt && isStale ? (
              <AppText className="mt-3 text-xs leading-4 text-stash-light-danger dark:text-stash-dark-danger">
                Cached rates are older than {syncIntervalLabel}. Sync again to
                refresh them.
              </AppText>
            ) : null}

            {syncError ? (
              <AppText className="mt-3 text-xs leading-4 text-stash-light-danger dark:text-stash-dark-danger">
                {syncError}
              </AppText>
            ) : null}

            <View className="mt-5">
              <AppButton
                label={rates ? "Re-sync rates" : "Sync rates"}
                variant="filled"
                isLoading={isSyncing}
                symbol={{
                  ios: "arrow.triangle.2.circlepath",
                  android: "sync",
                  web: "sync",
                }}
                onPress={() => void handleSync()}
              />
            </View>
          </View>

          {isInitializing ? (
            <View className="mt-8 gap-4">
              <Skeleton className="h-6 w-44 rounded-full" />
              <Skeleton className="h-40 w-full rounded-[24px]" />
              <Skeleton className="h-40 w-full rounded-[24px]" />
            </View>
          ) : !rates ? (
            <View className="mt-8">
              <EmptyState
                title="No cached exchange rates yet"
                description="Sync exchange rates to enable currency conversion across your wallets."
                actionLabel="Sync now"
                onAction={() => void handleSync()}
              />
            </View>
          ) : (
            <View className="mt-8">
              <View>
                <AppText
                  variant="title"
                  className="text-lg text-stash-light-text dark:text-stash-dark-text"
                >
                  Conversion rates
                </AppText>
                <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  Stored locally for offline conversions.
                </AppText>
              </View>

              <View className="mt-5 gap-4">
                {SUPPORTED_CURRENCIES.map((base) => {
                  const baseMeta = CURRENCY_META[base];
                  const quotes = SUPPORTED_CURRENCIES.filter(
                    (currency) => currency !== base,
                  );

                  return (
                    <View
                      key={base}
                      className="overflow-hidden rounded-[24px] border border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                    >
                      <View className="flex-row items-center gap-3 border-b border-stash-light-border bg-stash-light-subtle px-4 py-3 dark:border-stash-dark-border dark:bg-stash-dark-subtle">
                        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-accent dark:bg-stash-dark-accent">
                          <AppText className="text-lg leading-6">
                            {baseMeta.flag}
                          </AppText>
                        </View>
                        <View className="min-w-0 flex-1">
                          <AppText
                            variant="title"
                            className="text-base text-stash-light-text dark:text-stash-dark-text"
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.7}
                          >
                            {base}
                          </AppText>
                          <AppText
                            className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.75}
                          >
                            {baseMeta.name}
                          </AppText>
                        </View>
                        <View className="min-w-0 shrink items-end">
                          <AppText
                            variant="caption"
                            className="text-right text-[11px] text-stash-light-secondary dark:text-stash-dark-secondary"
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.7}
                          >
                            1 {base} equals
                          </AppText>
                        </View>
                      </View>

                      {quotes.map((quote, index) => {
                        const quoteMeta = CURRENCY_META[quote];
                        const rate = rates[base][quote];
                        return (
                          <View key={quote}>
                            <View className="flex-row items-center gap-3 px-4 py-3">
                              <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                                <AppText className="text-base leading-5">
                                  {quoteMeta.flag}
                                </AppText>
                              </View>
                              <View className="min-w-0 flex-1">
                                <AppText
                                  variant="title"
                                  className="text-sm text-stash-light-text dark:text-stash-dark-text"
                                  numberOfLines={1}
                                >
                                  {quote}
                                </AppText>
                                <AppText
                                  className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.75}
                                >
                                  {quoteMeta.name}
                                </AppText>
                              </View>
                              <View className="min-w-0 max-w-[48%] shrink items-end pl-1">
                                <AppText
                                  variant="title"
                                  className="text-right text-base text-stash-light-primary dark:text-stash-dark-primary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.55}
                                >
                                  {formatExchangeRate(rate)}
                                </AppText>
                                <AppText
                                  variant="caption"
                                  className="text-right text-[11px] text-stash-light-secondary dark:text-stash-dark-secondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.75}
                                >
                                  {quoteMeta.symbol} · {quote}
                                </AppText>
                              </View>
                            </View>
                            {index < quotes.length - 1 ? (
                              <View className="ml-16 h-px bg-stash-light-border dark:bg-stash-dark-border" />
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
