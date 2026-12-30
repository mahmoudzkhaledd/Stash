import { useCallback, useMemo, useState } from "react";
import { router, Stack, useFocusEffect } from "expo-router";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  aggregateCurrencyTotals,
  buildGoalProgress,
  buildMonthlyCashFlow,
  buildWalletAllocations,
  sumConvertedBalances,
  type ConvertMinor,
} from "@/features/analytics/analytics";
import {
  SUPPORTED_CURRENCIES,
  isSupportedCurrency,
} from "@/features/currency/exchange-rates";
import {
  formatCompactAmount,
  formatCurrencyAmount,
  formatExactAmount,
} from "@/features/money/money-format";
import { getWalletIcon } from "@/features/wallets/wallet-icons";
import {
  getActiveWalletsWithBalances,
  getTransactionHistory,
  type HistoryTransactionRecord,
  type WalletWithBalances,
} from "@/features/wallets/wallet-repository";
import { useExchangeRates } from "@/providers/ExchangeRateProvider";
import { useAppPalette } from "@/theme/use-app-palette";
import { getWalletColorTheme } from "@/theme/wallet-colors";

const RANGE_OPTIONS = [
  { months: 3, label: "3M" },
  { months: 6, label: "6M" },
  { months: 12, label: "1Y" },
] as const;

type RangeMonths = (typeof RANGE_OPTIONS)[number]["months"];

const CHART_HEIGHT = 104;

function formatSignedCurrencyAmount(amountMinor: number, currency: string) {
  const formatted = formatCurrencyAmount(Math.abs(amountMinor), currency);
  if (amountMinor > 0) return `+${formatted}`;
  if (amountMinor < 0) return `-${formatted}`;
  return formatted;
}

function formatCompactCurrencyAmount(amountMinor: number, currency: string) {
  return `${formatCompactAmount(amountMinor)} ${currency}`;
}

export default function AnalyticsScreen() {
  const colors = useAppPalette();
  const {
    convertMinorAmount,
    isInitializing: isRatesInitializing,
    isSyncing: isRatesSyncing,
  } = useExchangeRates();
  const [wallets, setWallets] = useState<WalletWithBalances[]>([]);
  const [transactions, setTransactions] = useState<HistoryTransactionRecord[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const [rangeMonths, setRangeMonths] = useState<RangeMonths>(6);

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setLoadError("");
    try {
      const [nextWallets, nextTransactions] = await Promise.all([
        getActiveWalletsWithBalances(),
        getTransactionHistory(),
      ]);
      setWallets(nextWallets);
      setTransactions(nextTransactions);
      setSelectedCurrency((current) => {
        if (current) return current;
        const firstCurrency = aggregateCurrencyTotals(nextWallets)[0]
          ?.currency;
        return firstCurrency && isSupportedCurrency(firstCurrency)
          ? firstCurrency
          : "EGP";
      });
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load analytics",
      );
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadData(false);
    setIsRefreshing(false);
  }, [loadData]);

  const displayCurrency =
    selectedCurrency && isSupportedCurrency(selectedCurrency)
      ? selectedCurrency
      : "EGP";

  const convert = useCallback<ConvertMinor>(
    (amountMinor, from, to) => {
      try {
        return convertMinorAmount(amountMinor, from, to);
      } catch {
        return null;
      }
    },
    [convertMinorAmount],
  );

  const currencyTotals = useMemo(
    () => aggregateCurrencyTotals(wallets),
    [wallets],
  );

  const totalSavingsMinor = useMemo(() => {
    const balances = wallets.flatMap((wallet) => wallet.balances);
    return sumConvertedBalances(balances, displayCurrency, convert);
  }, [wallets, displayCurrency, convert]);

  const walletAllocations = useMemo(
    () => buildWalletAllocations(wallets, displayCurrency, convert),
    [wallets, displayCurrency, convert],
  );

  const currencyBreakdown = useMemo(() => {
    return currencyTotals
      .map((item) => ({
        ...item,
        convertedMinor: convert(
          item.amountMinor,
          item.currency,
          displayCurrency,
        ),
      }))
      .sort(
        (first, second) =>
          (second.convertedMinor ?? -1) - (first.convertedMinor ?? -1),
      );
  }, [currencyTotals, displayCurrency, convert]);

  const cashFlow = useMemo(
    () =>
      buildMonthlyCashFlow(
        transactions,
        rangeMonths,
        displayCurrency,
        convert,
      ),
    [transactions, rangeMonths, displayCurrency, convert],
  );

  const goals = useMemo(
    () => buildGoalProgress(wallets, convert),
    [wallets, convert],
  );

  const currentMonthBucket = cashFlow.buckets[cashFlow.buckets.length - 1];
  const netThisMonthMinor =
    currentMonthBucket && !currentMonthBucket.hasConversionError
      ? currentMonthBucket.inflowMinor - currentMonthBucket.outflowMinor
      : null;

  const hasCashFlowActivity =
    cashFlow.totalInflowMinor > 0 || cashFlow.totalOutflowMinor > 0;
  const maxCashFlowMinor = Math.max(
    1,
    ...cashFlow.buckets.flatMap((bucket) => [
      bucket.inflowMinor,
      bucket.outflowMinor,
    ]),
  );
  const isRatesLoading = isRatesInitializing || isRatesSyncing;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Stack.Screen
        options={{
          title: "Savings analytics",
          headerShown: true,
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <SafeAreaView edges={[]} className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerClassName="px-5 pb-36 pt-4"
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
          {isLoading ? (
            <View className="gap-5">
              <View className="flex-row items-start justify-between gap-4">
                <View className="flex-1 gap-2">
                  <Skeleton className="h-4 w-32 rounded-full" />
                  <Skeleton className="h-10 w-52 rounded-full" />
                  <Skeleton className="h-4 w-44 rounded-full" />
                </View>
                <Skeleton className="h-12 w-12 rounded-[18px]" />
              </View>
              <View className="flex-row gap-3">
                <Skeleton className="h-24 flex-1 rounded-[20px]" />
                <Skeleton className="h-24 flex-1 rounded-[20px]" />
              </View>
              <Skeleton className="h-64 w-full rounded-[24px]" />
              <Skeleton className="h-44 w-full rounded-[24px]" />
            </View>
          ) : loadError ? (
            <View className="mt-6 items-center gap-4 py-4">
              <View className="items-center gap-2">
                <AppText
                  variant="title"
                  className="text-lg text-stash-light-text dark:text-stash-dark-text"
                >
                  Could not load analytics
                </AppText>
                <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  {loadError}
                </AppText>
              </View>
              <AppButton
                label="Try again"
                variant="outlined"
                onPress={() => void loadData()}
              />
            </View>
          ) : wallets.length === 0 ? (
            <View className="mt-6">
              <EmptyState
                title="No analytics yet"
                description="Create a wallet and add money to unlock savings insights."
                actionLabel="Create wallet"
                onAction={() => router.push("/create-wallet")}
              />
            </View>
          ) : (
            <>
              <View className="pt-1">
                <View className="flex-row items-center gap-3">
                  <View className="h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-stash-light-accent dark:bg-stash-dark-accent">
                    <SymbolView
                      name={{
                        ios: "chart.bar.xaxis",
                        android: "bar_chart",
                        web: "bar_chart",
                      }}
                      tintColor={colors.accentText}
                      size={24}
                      style={{ width: 24, height: 24 }}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <AppText
                      variant="caption"
                      className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                    >
                      Total savings in {displayCurrency}
                    </AppText>
                    <AppText
                      variant="headline"
                      className="mt-1 text-[36px] leading-[42px] text-stash-light-text dark:text-stash-dark-text"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.4}
                    >
                      {totalSavingsMinor === null
                        ? "—"
                        : formatCurrencyAmount(
                            totalSavingsMinor,
                            displayCurrency,
                          )}
                    </AppText>
                    <AppText className="mt-1.5 text-xs leading-4 text-stash-light-secondary dark:text-stash-dark-secondary">
                      {totalSavingsMinor === null
                        ? isRatesLoading
                          ? "Loading cached exchange rates…"
                          : "Sync exchange rates to see converted totals."
                        : "Converted using cached exchange rates."}
                    </AppText>
                  </View>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-2 pr-5 pt-4"
                >
                  {SUPPORTED_CURRENCIES.map((currency) => {
                    const selected = displayCurrency === currency;
                    return (
                      <Pressable
                        key={currency}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Show analytics in ${currency}`}
                        onPress={() => setSelectedCurrency(currency)}
                        className={`h-10 flex-row items-center gap-1.5 rounded-full border px-4 ${
                          selected
                            ? "border-transparent bg-stash-light-primary dark:bg-stash-dark-primary"
                            : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
                        }`}
                        style={({ pressed }) => ({
                          opacity: pressed ? 0.8 : 1,
                        })}
                      >
                        <AppText
                          variant="title"
                          className={`text-xs ${
                            selected
                              ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                              : "text-stash-light-text dark:text-stash-dark-text"
                          }`}
                        >
                          {currency}
                        </AppText>
                        {selected ? (
                          <SymbolView
                            name={{
                              ios: "checkmark",
                              android: "check",
                              web: "check",
                            }}
                            tintColor={colors.textOnPrimary}
                            size={14}
                            style={{ width: 14, height: 14 }}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View className="mt-6 flex-row items-stretch border-y border-stash-light-border py-4 dark:border-stash-dark-border">
                <View className="min-w-0 flex-1 pr-3">
                  <AppText
                    variant="caption"
                    className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                  >
                    Active wallets
                  </AppText>
                  <AppText
                    variant="headline"
                    className="mt-2 text-2xl text-stash-light-text dark:text-stash-dark-text"
                    numberOfLines={1}
                  >
                    {wallets.length}
                  </AppText>
                  <AppText
                    className="mt-1 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                    numberOfLines={1}
                  >
                    {currencyTotals.length}{" "}
                    {currencyTotals.length === 1 ? "currency" : "currencies"}{" "}
                    held
                  </AppText>
                </View>

                <View className="min-w-0 flex-1 border-l border-stash-light-border pl-3 dark:border-stash-dark-border">
                  <AppText
                    variant="caption"
                    className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                  >
                    Net this month
                  </AppText>
                  <AppText
                    variant="headline"
                    className={`mt-2 text-2xl ${
                      netThisMonthMinor === null
                        ? "text-stash-light-secondary dark:text-stash-dark-secondary"
                        : netThisMonthMinor < 0
                          ? "text-stash-light-danger dark:text-stash-dark-danger"
                          : "text-stash-light-primary dark:text-stash-dark-primary"
                    }`}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.45}
                  >
                    {netThisMonthMinor === null
                      ? "—"
                      : formatSignedCurrencyAmount(
                          netThisMonthMinor,
                          displayCurrency,
                        )}
                  </AppText>
                  <AppText
                    className="mt-1 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                    numberOfLines={1}
                  >
                    Deposits minus withdrawals
                  </AppText>
                </View>
              </View>

              <View className="mt-8">
                <View className="flex-row items-center justify-between gap-3">
                  <AppText
                    variant="title"
                    className="min-w-0 flex-1 text-lg text-stash-light-text dark:text-stash-dark-text"
                  >
                    Cash flow
                  </AppText>
                  <View className="shrink-0 flex-row rounded-full bg-stash-light-subtle p-1 dark:bg-stash-dark-subtle">
                    {RANGE_OPTIONS.map((option) => {
                      const selected = rangeMonths === option.months;
                      return (
                        <Pressable
                          key={option.months}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => setRangeMonths(option.months)}
                          className={`h-7 items-center justify-center rounded-full px-3 ${
                            selected
                              ? "bg-stash-light-primary dark:bg-stash-dark-primary"
                              : "bg-transparent"
                          }`}
                        >
                          <AppText
                            variant="title"
                            className={`text-[11px] ${
                              selected
                                ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                                : "text-stash-light-secondary dark:text-stash-dark-secondary"
                            }`}
                          >
                            {option.label}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  Deposits and withdrawals, excluding internal transfers.
                </AppText>

                <View className="mt-4 rounded-[20px] bg-stash-light-background p-4 dark:bg-stash-dark-background">
                  <View className="flex-row gap-4">
                    <View className="min-w-0 flex-1">
                      <View className="flex-row items-center gap-1.5">
                        <View
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: colors.primary }}
                        />
                        <AppText
                          variant="caption"
                          className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                        >
                          Inflow
                        </AppText>
                      </View>
                      <AppText
                        variant="title"
                        className="mt-1 text-sm text-stash-light-text dark:text-stash-dark-text"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                      >
                        {formatCompactCurrencyAmount(
                          cashFlow.totalInflowMinor,
                          displayCurrency,
                        )}
                      </AppText>
                    </View>
                    <View className="min-w-0 flex-1 items-end">
                      <View className="flex-row items-center gap-1.5">
                        <View
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: colors.danger }}
                        />
                        <AppText
                          variant="caption"
                          className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                        >
                          Outflow
                        </AppText>
                      </View>
                      <AppText
                        variant="title"
                        className="mt-1 text-right text-sm text-stash-light-text dark:text-stash-dark-text"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                      >
                        {formatCompactCurrencyAmount(
                          cashFlow.totalOutflowMinor,
                          displayCurrency,
                        )}
                      </AppText>
                    </View>
                  </View>

                  {hasCashFlowActivity ? (
                    <View className="mt-5 flex-row items-end gap-1">
                      {cashFlow.buckets.map((bucket) => {
                        const inflowHeight =
                          bucket.inflowMinor > 0
                            ? Math.max(
                                4,
                                Math.round(
                                  (bucket.inflowMinor / maxCashFlowMinor) *
                                    CHART_HEIGHT,
                                ),
                              )
                            : 2;
                        const outflowHeight =
                          bucket.outflowMinor > 0
                            ? Math.max(
                                4,
                                Math.round(
                                  (bucket.outflowMinor / maxCashFlowMinor) *
                                    CHART_HEIGHT,
                                ),
                              )
                            : 2;
                        const barWidth = rangeMonths === 12 ? 5 : 8;

                        return (
                          <View
                            key={bucket.key}
                            className="min-w-0 flex-1 items-center"
                          >
                            <View
                              className="w-full flex-row items-end justify-center gap-1"
                              style={{ height: CHART_HEIGHT }}
                            >
                              <View
                                style={{
                                  width: barWidth,
                                  height: inflowHeight,
                                  borderRadius: barWidth / 2,
                                  backgroundColor:
                                    bucket.inflowMinor > 0
                                      ? colors.primary
                                      : colors.subtleFill,
                                }}
                              />
                              <View
                                style={{
                                  width: barWidth,
                                  height: outflowHeight,
                                  borderRadius: barWidth / 2,
                                  backgroundColor:
                                    bucket.outflowMinor > 0
                                      ? colors.danger
                                      : colors.subtleFill,
                                }}
                              />
                            </View>
                            <AppText
                              variant="caption"
                              className="mt-2 text-[10px] text-stash-light-secondary dark:text-stash-dark-secondary"
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.6}
                            >
                              {bucket.label}
                            </AppText>
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <View
                      className="items-center justify-center px-4"
                      style={{ height: CHART_HEIGHT + 24 }}
                    >
                      <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                        No deposits or withdrawals in this period.
                      </AppText>
                    </View>
                  )}

                  {cashFlow.hasConversionError ? (
                    <AppText className="mt-3 text-xs leading-4 text-stash-light-danger dark:text-stash-dark-danger">
                      Some transactions could not be converted with cached
                      exchange rates.
                    </AppText>
                  ) : null}
                </View>
              </View>

              <View className="mt-8">
                <AppText
                  variant="title"
                  className="text-lg text-stash-light-text dark:text-stash-dark-text"
                >
                  Wallet allocation
                </AppText>
                <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  Share of total savings by wallet.
                </AppText>

                {walletAllocations.length === 0 ? (
                  <View className="mt-4 items-center py-6">
                    <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                      Add money to a wallet to see its allocation.
                    </AppText>
                  </View>
                ) : (
                  <View className="mt-4 border-y border-stash-light-border dark:border-stash-dark-border">
                    {walletAllocations.map((allocation, index) => {
                      const walletTheme = getWalletColorTheme(
                        allocation.wallet.color,
                        {
                          background: colors.subtleFill,
                          foreground: colors.primary,
                        },
                      );
                      const barWidth =
                        allocation.share === null
                          ? 0
                          : Math.min(100, Math.max(0, allocation.share));
                      return (
                        <View key={allocation.wallet.id}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Open ${allocation.wallet.name}`}
                            onPress={() =>
                              router.push({
                                pathname: "/wallet/[walletId]",
                                params: { walletId: allocation.wallet.id },
                              })
                            }
                            className="py-4"
                            style={({ pressed }) => ({
                              opacity: pressed ? 0.75 : 1,
                            })}
                          >
                            <View className="flex-row items-center gap-3">
                              <View
                                className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
                                style={{
                                  backgroundColor: walletTheme.background,
                                }}
                              >
                                <SymbolView
                                  name={getWalletIcon(
                                    allocation.wallet.icon,
                                  )}
                                  tintColor={walletTheme.foreground}
                                  size={20}
                                  style={{ width: 20, height: 20 }}
                                />
                              </View>
                              <View className="min-w-0 flex-1">
                                <AppText
                                  variant="title"
                                  className="text-sm text-stash-light-text dark:text-stash-dark-text"
                                  numberOfLines={1}
                                >
                                  {allocation.wallet.name}
                                </AppText>
                                <AppText
                                  className="mt-0.5 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                                  numberOfLines={1}
                                >
                                  {allocation.share === null
                                    ? "Conversion unavailable"
                                    : `${Math.round(allocation.share)}% of savings`}
                                </AppText>
                              </View>
                              <View className="min-w-0 max-w-[45%] shrink items-end">
                                <AppText
                                  variant="title"
                                  className="text-right text-sm text-stash-light-primary dark:text-stash-dark-primary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.65}
                                >
                                  {allocation.amountMinor === null
                                    ? "—"
                                    : formatCompactCurrencyAmount(
                                        allocation.amountMinor,
                                        displayCurrency,
                                      )}
                                </AppText>
                              </View>
                            </View>
                            <View className="mt-2.5 h-2 overflow-hidden rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                              <View
                                className="h-full rounded-full"
                                style={{
                                  width: `${barWidth}%`,
                                  backgroundColor:
                                    allocation.wallet.color ?? colors.primary,
                                }}
                              />
                            </View>
                          </Pressable>
                          {index < walletAllocations.length - 1 ? (
                            <View className="ml-[52px] h-px bg-stash-light-border dark:bg-stash-dark-border" />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              <View className="mt-8">
                <AppText
                  variant="title"
                  className="text-lg text-stash-light-text dark:text-stash-dark-text"
                >
                  Currency mix
                </AppText>
                <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  Original balances by currency.
                </AppText>

                {currencyBreakdown.length === 0 ? (
                  <View className="mt-4 items-center py-6">
                    <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                      No currency balances yet.
                    </AppText>
                  </View>
                ) : (
                  <View className="mt-4 border-y border-stash-light-border dark:border-stash-dark-border">
                    {currencyBreakdown.map((item, index) => {
                      const share =
                        item.convertedMinor !== null &&
                        totalSavingsMinor !== null &&
                        totalSavingsMinor > 0
                          ? (item.convertedMinor / totalSavingsMinor) * 100
                          : null;
                      const barWidth =
                        share === null
                          ? 0
                          : Math.min(100, Math.max(0, share));
                      return (
                        <View key={item.currency}>
                          <View className="py-4">
                            <View className="flex-row items-center gap-3">
                              <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
                                <AppText
                                  variant="title"
                                  className="text-[11px] text-stash-light-primary dark:text-stash-dark-primary"
                                >
                                  {item.currency}
                                </AppText>
                              </View>
                              <View className="min-w-0 flex-1">
                                <AppText
                                  variant="title"
                                  className="text-sm text-stash-light-text dark:text-stash-dark-text"
                                  numberOfLines={1}
                                >
                                  {item.currency}
                                </AppText>
                                <AppText
                                  className="mt-0.5 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                                  numberOfLines={1}
                                >
                                  {formatExactAmount(item.amountMinor)}{" "}
                                  {item.currency}
                                </AppText>
                              </View>
                              <View className="min-w-0 max-w-[42%] shrink items-end">
                                <AppText
                                  variant="title"
                                  className="text-right text-sm text-stash-light-primary dark:text-stash-dark-primary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.65}
                                >
                                  {item.convertedMinor === null
                                    ? "—"
                                    : formatCompactCurrencyAmount(
                                        item.convertedMinor,
                                        displayCurrency,
                                      )}
                                </AppText>
                                <AppText
                                  variant="caption"
                                  className="text-right text-[11px] text-stash-light-secondary dark:text-stash-dark-secondary"
                                  numberOfLines={1}
                                >
                                  {share === null
                                    ? "Unavailable"
                                    : `${Math.round(share)}% of total`}
                                </AppText>
                              </View>
                            </View>
                            <View className="mt-2.5 h-2 overflow-hidden rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                              <View
                                className="h-full rounded-full bg-stash-light-primary dark:bg-stash-dark-primary"
                                style={{ width: `${barWidth}%` }}
                              />
                            </View>
                          </View>
                          {index < currencyBreakdown.length - 1 ? (
                            <View className="ml-[52px] h-px bg-stash-light-border dark:bg-stash-dark-border" />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              {goals.length > 0 ? (
                <View className="mt-8">
                  <AppText
                    variant="title"
                    className="text-lg text-stash-light-text dark:text-stash-dark-text"
                  >
                    Savings goals
                  </AppText>
                  <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                    Progress toward wallet targets.
                  </AppText>

                  <View className="mt-4 border-y border-stash-light-border dark:border-stash-dark-border">
                    {goals.map((goal, index) => {
                      const walletTheme = getWalletColorTheme(goal.wallet.color, {
                        background: colors.subtleFill,
                        foreground: colors.primary,
                      });
                      const barWidth =
                        goal.progress === null
                          ? 0
                          : Math.min(100, Math.max(0, goal.progress));
                      return (
                        <View key={goal.wallet.id}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Open ${goal.wallet.name}`}
                            onPress={() =>
                              router.push({
                                pathname: "/wallet/[walletId]",
                                params: { walletId: goal.wallet.id },
                              })
                            }
                            className="py-4"
                            style={({ pressed }) => ({
                              opacity: pressed ? 0.75 : 1,
                            })}
                          >
                            <View className="flex-row items-center gap-3">
                              <View
                                className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px]"
                                style={{
                                  backgroundColor: walletTheme.background,
                                }}
                              >
                                <SymbolView
                                  name={getWalletIcon(goal.wallet.icon)}
                                  tintColor={walletTheme.foreground}
                                  size={20}
                                  style={{ width: 20, height: 20 }}
                                />
                              </View>
                              <View className="min-w-0 flex-1">
                                <AppText
                                  variant="title"
                                  className="text-sm text-stash-light-text dark:text-stash-dark-text"
                                  numberOfLines={1}
                                >
                                  {goal.wallet.name}
                                </AppText>
                                <AppText
                                  className="mt-0.5 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.7}
                                >
                                  {goal.savedMinor === null
                                    ? "Conversion unavailable"
                                    : `${formatCompactAmount(goal.savedMinor)} / ${formatCompactAmount(goal.targetMinor)} ${goal.targetCurrency}`}
                                </AppText>
                              </View>
                              <View className="shrink-0 rounded-full bg-stash-light-accent px-2.5 py-1 dark:bg-stash-dark-accent">
                                <AppText
                                  variant="title"
                                  className="text-xs text-stash-light-accentText dark:text-stash-dark-accentText"
                                >
                                  {goal.progress === null
                                    ? "—"
                                    : `${Math.round(goal.progress)}%`}
                                </AppText>
                              </View>
                            </View>
                            <View className="mt-2.5 h-2 overflow-hidden rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                              <View
                                className="h-full rounded-full bg-stash-light-primary dark:bg-stash-dark-primary"
                                style={{ width: `${barWidth}%` }}
                              />
                            </View>
                            {goal.isReached ? (
                              <AppText
                                variant="caption"
                                className="mt-2 text-xs text-stash-light-primary dark:text-stash-dark-primary"
                              >
                                Goal reached
                              </AppText>
                            ) : null}
                          </Pressable>
                          {index < goals.length - 1 ? (
                            <View className="ml-[52px] h-px bg-stash-light-border dark:bg-stash-dark-border" />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
