import { AppButton } from "@/components/ui/app-button";
import { AppDropdown } from "@/components/ui/app-dropdown";
import { AppText } from "@/components/ui/app-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCurrencyAmount,
  formatExactAmount,
} from "@/features/money/money-format";
import { getWalletIcon } from "@/features/wallets/wallet-icons";
import {
  archiveWallet,
  getWalletDetails,
  updateWalletDisplayCurrency,
  type WalletBalanceRecord,
  type WalletRecord,
  type WalletTransactionRecord,
} from "@/features/wallets/wallet-repository";
import { useAppPalette } from "@/theme/use-app-palette";
import { getWalletColorTheme } from "@/theme/wallet-colors";
import { useToast } from "@/providers/ToastProvider";
import { Stack, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const currencies = ["EGP", "USD", "EUR", "GBP", "AED", "SAR"];

async function convertMinorAmount(
  amountMinor: number,
  from: string,
  to: string,
) {
  if (from === to) return amountMinor;
  const response = await fetch(
    `https://api.frankfurter.dev/v2/rate/${from}/${to}`,
  );
  if (!response.ok) throw new Error("Exchange rate unavailable");
  const data = (await response.json()) as { rate?: number };
  if (!Number.isFinite(data.rate)) throw new Error("Invalid exchange rate");
  return Math.round(amountMinor * data.rate!);
}

async function convertUnifiedBalance(
  balances: WalletBalanceRecord[],
  displayCurrency: string,
) {
  const converted = await Promise.all(
    balances.map((balance) =>
      convertMinorAmount(
        balance.amount_minor,
        balance.currency,
        displayCurrency,
      ),
    ),
  );
  return converted.reduce((sum, amount) => sum + amount, 0);
}

export default function WalletDetailsScreen() {
  const { walletId } = useLocalSearchParams<{ walletId: string }>();
  const colors = useAppPalette();
  const { showToast } = useToast();
  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [balances, setBalances] = useState<WalletBalanceRecord[]>([]);
  const [transactions, setTransactions] = useState<WalletTransactionRecord[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [unifiedMinor, setUnifiedMinor] = useState<number | null>(null);
  const [conversionStatus, setConversionStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [targetBalanceMinor, setTargetBalanceMinor] = useState<number | null>(
    null,
  );
  const [isChangingCurrency, setIsChangingCurrency] = useState(false);
  const [currencyError, setCurrencyError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const openDisplayCurrencyRef = useRef<(() => void) | null>(null);

  const loadUnifiedBalance = useCallback(
    async (nextWallet: WalletRecord, nextBalances: WalletBalanceRecord[]) => {
      const displayCurrency =
        nextWallet.display_currency ?? nextWallet.target_currency ?? "EGP";
      setConversionStatus("loading");
      setUnifiedMinor(null);
      setTargetBalanceMinor(null);

      try {
        const unified = await convertUnifiedBalance(
          nextBalances,
          displayCurrency,
        );
        setUnifiedMinor(unified);
        setConversionStatus("ready");

        if (nextWallet.target_amount && nextWallet.target_currency) {
          const targetBalance = await convertUnifiedBalance(
            nextBalances,
            nextWallet.target_currency,
          );
          setTargetBalanceMinor(targetBalance);
        }
      } catch {
        setConversionStatus("error");
      }
    },
    [],
  );

  const loadDetails = useCallback(async () => {
    if (!walletId) return;
    setIsLoading(true);
    try {
      const details = await getWalletDetails(walletId);
      setWallet(details.wallet);
      setBalances(details.balances);
      setTransactions(details.transactions);
      if (details.wallet) {
        await loadUnifiedBalance(details.wallet, details.balances);
      }
    } finally {
      setIsLoading(false);
    }
  }, [walletId, loadUnifiedBalance]);

  useFocusEffect(
    useCallback(() => {
      void loadDetails();
    }, [loadDetails]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadDetails();
    setIsRefreshing(false);
  }, [loadDetails]);

  const changeDisplayCurrency = async (displayCurrency: string) => {
    if (!wallet || wallet.display_currency === displayCurrency) return;
    setIsChangingCurrency(true);
    setCurrencyError("");
    try {
      const updated = await updateWalletDisplayCurrency(
        wallet.id,
        displayCurrency,
      );
      setWallet(updated);
      await loadUnifiedBalance(updated, balances);
    } catch (error) {
      setCurrencyError(
        error instanceof Error
          ? error.message
          : "Could not save display currency",
      );
    } finally {
      setIsChangingCurrency(false);
    }
  };

  const performDeleteWallet = useCallback(async () => {
    if (!wallet || isDeleting) return;
    setIsDeleting(true);
    try {
      await archiveWallet(wallet.id);
      showToast("Wallet deleted", "success");
      router.back();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not delete wallet",
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  }, [wallet, isDeleting, showToast]);

  const handleDeletePress = useCallback(() => {
    if (!wallet || isDeleting) return;
    const message = `Are you sure you want to delete "${wallet.name}"? This cannot be undone.`;
    if (Platform.OS === "web") {
      if (
        typeof globalThis.confirm === "function" &&
        globalThis.confirm(message)
      ) {
        void performDeleteWallet();
      }
      return;
    }
    Alert.alert("Delete wallet", message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => void performDeleteWallet(),
      },
    ]);
  }, [wallet, isDeleting, performDeleteWallet]);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-stash-light-surface px-5 pt-4 dark:bg-stash-dark-surface">
        <View className="gap-5">
          <View className="flex-row items-center gap-3">
            <Skeleton className="h-14 w-14 rounded-[18px]" />
            <View className="flex-1 gap-2">
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-8 w-44 rounded-full" />
            </View>
          </View>
          <View className="flex-row gap-3">
            <Skeleton className="h-14 flex-1 rounded-full" />
            <Skeleton className="h-14 flex-1 rounded-full" />
          </View>
          <Skeleton className="h-14 w-full rounded-full" />
          <Skeleton className="h-28 w-full rounded-[24px]" />
          <Skeleton className="h-24 w-full rounded-[24px]" />
        </View>
      </SafeAreaView>
    );
  }

  if (!wallet) {
    return (
      <SafeAreaView className="flex-1 bg-stash-light-surface px-5 pt-6 dark:bg-stash-dark-surface">
        <EmptyState
          variant="not-found"
          title="Wallet not found"
          description="This wallet may have been archived or is no longer available."
          actionLabel="Back to home"
          onAction={() => router.replace("/(app)")}
        />
      </SafeAreaView>
    );
  }

  const totalTargetMinor = wallet.target_amount ?? 0;
  const targetCurrency = wallet.target_currency;
  const rawProgress =
    totalTargetMinor > 0 && targetBalanceMinor !== null
      ? (targetBalanceMinor / totalTargetMinor) * 100
      : 0;
  const targetProgress = Math.min(100, Math.max(0, rawProgress));
  const walletTheme = getWalletColorTheme(wallet.color, {
    background: colors.subtleFill,
    foreground: colors.primary,
  });
  const displayBalances = balances.filter(
    (balance) => balance.amount_minor > 0,
  );
  return (
    <SafeAreaView
      edges={["bottom"]}
      className="flex-1 bg-stash-light-surface dark:bg-stash-dark-surface"
    >
      <Stack.Screen
        options={{
          title: wallet.name,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit wallet"
              hitSlop={8}
              onPress={() =>
                router.push({
                  pathname: "/(app)/edit-wallet",
                  params: { walletId: wallet.id },
                })
              }
              className="h-10 w-10 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle"
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <SymbolView
                name={{ ios: "pencil", android: "edit", web: "edit" }}
                tintColor={colors.text}
                size={19}
                style={{ width: 19, height: 19 }}
              />
            </Pressable>
          ),
        }}
      />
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
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <View
              className="h-14 w-14 shrink-0 items-center justify-center rounded-[18px]"
              style={{ backgroundColor: walletTheme.background }}
            >
              <SymbolView
                name={getWalletIcon(wallet.icon)}
                tintColor={walletTheme.foreground}
                size={26}
                style={{ width: 26, height: 26 }}
              />
            </View>
            <View className="min-w-0 flex-1">
              <AppText
                variant="caption"
                className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
              >
                Available balance
              </AppText>
              {conversionStatus === "ready" ? (
                <AppText
                  variant="headline"
                  className="mt-0.5 text-[30px] leading-[36px] text-stash-light-text dark:text-stash-dark-text"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                >
                  {formatCurrencyAmount(
                    unifiedMinor ?? 0,
                    wallet.display_currency,
                  )}
                </AppText>
              ) : conversionStatus === "loading" ? (
                <AppText
                  variant="headline"
                  className="mt-0.5 text-[30px] leading-[36px] text-stash-light-secondary dark:text-stash-dark-secondary"
                >
                  ...
                </AppText>
              ) : (
                <AppText
                  variant="title"
                  className="mt-0.5 text-2xl text-stash-light-primary dark:text-stash-dark-primary"
                >
                  Unavailable
                </AppText>
              )}
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change display currency"
            onPress={() => openDisplayCurrencyRef.current?.()}
            className="h-11 shrink-0 flex-row items-center gap-2 rounded-full border border-stash-light-border bg-stash-light-background px-4 dark:border-stash-dark-border dark:bg-stash-dark-background"
          >
            <AppText
              variant="caption"
              className="text-sm text-stash-light-text dark:text-stash-dark-text"
            >
              {wallet.display_currency}
            </AppText>
            <SymbolView
              name={{
                ios: "chevron.down",
                android: "expand_more",
                web: "expand_more",
              }}
              tintColor={colors.secondaryText}
              size={14}
              style={{ width: 14, height: 14 }}
            />
          </Pressable>
        </View>

        {conversionStatus === "error" ? (
          <AppText className="mt-2 text-sm text-stash-light-danger dark:text-stash-dark-danger">
            Could not refresh converted balance. Original currency balances are
            shown below.
          </AppText>
        ) : null}

        {displayBalances.length > 0 ? (
          <View className="mt-6 gap-3">
            <View className="flex-row items-center justify-between gap-3">
              <AppText
                variant="title"
                className="text-base text-stash-light-text dark:text-stash-dark-text"
              >
                Your balances
              </AppText>
              <AppText
                variant="caption"
                className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
              >
                Original currencies
              </AppText>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              alwaysBounceHorizontal
              decelerationRate="fast"
              contentContainerClassName="gap-2 pr-5"
            >
              {displayBalances.map((balance) => (
                <View
                  key={balance.currency}
                  className="flex-row items-center gap-2 rounded-full bg-stash-light-subtle px-4 py-2.5 dark:bg-stash-dark-subtle"
                >
                  <View
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: wallet.color ?? colors.primary,
                    }}
                  />
                  <AppText
                    variant="title"
                    className="text-xs text-stash-light-text dark:text-stash-dark-text"
                  >
                    {balance.currency}
                  </AppText>
                  <AppText
                    variant="caption"
                    className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                    numberOfLines={1}
                  >
                    {formatExactAmount(balance.amount_minor)}
                  </AppText>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <AppDropdown
          label="Display currency"
          placeholder="Choose display currency"
          hideTrigger
          value={wallet.display_currency}
          options={currencies.map((currency) => ({
            value: currency,
            label: currency,
          }))}
          onChange={(currency) => void changeDisplayCurrency(currency)}
          triggerRef={openDisplayCurrencyRef}
        />
        {isChangingCurrency ? (
          <AppText className="mt-2 text-center text-xs text-stash-light-secondary dark:text-stash-dark-secondary">
            Saving display currency…
          </AppText>
        ) : null}
        {currencyError ? (
          <AppText
            variant="caption"
            className="mt-2 text-center text-xs text-stash-light-danger dark:text-stash-dark-danger"
          >
            {currencyError}
          </AppText>
        ) : null}

        <View className="mt-4 flex-row gap-3">
          <View className="flex-1">
            <AppButton
              label="Add money"
              symbol={{
                ios: "plus",
                android: "add",
                web: "add",
              }}
              onPress={() =>
                router.push({
                  pathname: "/(app)/add-money",
                  params: { walletId: wallet.id },
                })
              }
            />
          </View>
          <View className="flex-1">
            <AppButton
              label="Withdraw"
              variant="outlined"
              symbol={{
                ios: "arrow.up.right",
                android: "north_east",
                web: "north_east",
              }}
              onPress={() =>
                router.push({
                  pathname: "/(app)/withdraw-money",
                  params: { walletId: wallet.id },
                })
              }
            />
          </View>
        </View>

        <View className="mt-3">
          <AppButton
            label="Transfer money"
            variant="outlined"
            symbol={{
              ios: "arrow.left.arrow.right",
              android: "swap_horiz",
              web: "swap_horiz",
            }}
            onPress={() =>
              router.push({
                pathname: "/(app)/transfer-money",
                params: { walletId: wallet.id },
              })
            }
          />
        </View>

        {totalTargetMinor > 0 && targetCurrency ? (
          <>
            <View className="mt-6 h-px bg-stash-light-border dark:bg-stash-dark-border" />
            <View className="mt-5 gap-4">
              <View className="flex-row items-center justify-between gap-3">
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-accent dark:bg-stash-dark-accent">
                    <SymbolView
                      name={{
                        ios: "target",
                        android: "track_changes",
                        web: "track_changes",
                      }}
                      tintColor={colors.accentText}
                      size={20}
                      style={{ width: 20, height: 20 }}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <AppText
                      variant="title"
                      className="text-base text-stash-light-text dark:text-stash-dark-text"
                    >
                      Savings target
                    </AppText>
                    <AppText
                      className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.65}
                    >
                      {formatExactAmount(totalTargetMinor)} {targetCurrency}
                    </AppText>
                  </View>
                </View>
                {targetBalanceMinor !== null ? (
                  <View className="rounded-full bg-stash-light-accent px-3 py-1.5 dark:bg-stash-dark-accent">
                    <AppText
                      variant="title"
                      className="text-xs text-stash-light-accentText dark:text-stash-dark-accentText"
                    >
                      {Math.round(rawProgress)}%
                    </AppText>
                  </View>
                ) : null}
              </View>

              {targetBalanceMinor !== null ? (
                <>
                  <View className="h-2.5 overflow-hidden rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                    <View
                      className="h-full rounded-full bg-stash-light-primary dark:bg-stash-dark-primary"
                      style={{ width: `${targetProgress}%` }}
                    />
                  </View>
                  <View className="flex-row items-center justify-between gap-3">
                    <AppText
                      className="min-w-0 flex-1 text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.65}
                    >
                      Saved {formatExactAmount(targetBalanceMinor)}{" "}
                      {targetCurrency}
                    </AppText>
                    {targetBalanceMinor >= totalTargetMinor ? (
                      <AppText
                        variant="caption"
                        className="shrink-0 text-sm text-stash-light-primary dark:text-stash-dark-primary"
                      >
                        Goal reached
                      </AppText>
                    ) : (
                      <AppText
                        className="min-w-0 flex-1 text-right text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.65}
                      >
                        Remaining{" "}
                        {formatExactAmount(totalTargetMinor - targetBalanceMinor)}{" "}
                        {targetCurrency}
                      </AppText>
                    )}
                  </View>
                </>
              ) : (
                <AppText className="text-sm text-stash-light-danger dark:text-stash-dark-danger">
                  Could not refresh target progress
                </AppText>
              )}
            </View>
          </>
        ) : null}

        <View className="mt-6 h-px bg-stash-light-border dark:bg-stash-dark-border" />

        <View className="mt-5 gap-3">
          <View className="flex-row items-center justify-between">
            <AppText
              variant="title"
              className="text-lg text-stash-light-text dark:text-stash-dark-text"
            >
              Transactions
            </AppText>
            {transactions.length > 0 ? (
              <View className="rounded-full bg-stash-light-subtle px-2.5 py-0.5 dark:bg-stash-dark-subtle">
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                >
                  {transactions.length}
                </AppText>
              </View>
            ) : null}
          </View>

          {transactions.length === 0 ? (
            <EmptyState
              title="No transactions yet"
              description="Deposits and withdrawals for this wallet will appear here."
            />
          ) : (
            <View>
              {transactions.map((transaction, index) => {
                const isOutgoing =
                  transaction.type === "withdrawal" ||
                  transaction.type === "transfer_out";
                const isRejected = transaction.status === "rejected";
                const canWithdraw =
                  !isRejected &&
                  !isOutgoing &&
                  transaction.amount_minor > 0;
                const transactionLabel =
                  transaction.type === "deposit"
                    ? "Deposit"
                    : transaction.type === "withdrawal"
                      ? "Withdrawal"
                      : transaction.type === "transfer_out"
                        ? "Transfer out"
                        : transaction.type === "transfer_in"
                          ? "Transfer in"
                          : "Reversal";
                const date = new Date(
                  transaction.created_at,
                ).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                });
                return (
                  <View key={transaction.id}>
                    <View className="flex-row items-start gap-3 py-4">
                      <View
                        className="h-11 w-11 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: isOutgoing
                            ? colors.subtleFill
                            : colors.accent,
                        }}
                      >
                        <SymbolView
                          name={
                            isOutgoing
                              ? {
                                  ios: "arrow.up.right",
                                  android: "north_east",
                                  web: "north_east",
                                }
                              : {
                                  ios: "arrow.down.left",
                                  android: "south_west",
                                  web: "south_west",
                                }
                          }
                          tintColor={
                            isOutgoing ? colors.text : colors.accentText
                          }
                          size={20}
                          style={{ width: 20, height: 20 }}
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <View className="flex-row items-center gap-2">
                          <AppText
                            variant="title"
                            className="text-sm text-stash-light-text dark:text-stash-dark-text"
                            numberOfLines={1}
                          >
                            {transactionLabel}
                          </AppText>
                          {isRejected ? (
                            <View className="rounded-full bg-stash-light-subtle px-2 py-0.5 dark:bg-stash-dark-subtle">
                              <AppText
                                variant="caption"
                                className="text-[10px] text-stash-light-primary dark:text-stash-dark-primary"
                              >
                                Rejected
                              </AppText>
                            </View>
                          ) : null}
                        </View>
                        <AppText
                          className="mt-0.5 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                          numberOfLines={1}
                        >
                          {date}
                        </AppText>
                        {transaction.note ? (
                          <AppText
                            className="mt-1 text-xs leading-4 text-stash-light-secondary dark:text-stash-dark-secondary"
                            numberOfLines={2}
                          >
                            {transaction.note}
                          </AppText>
                        ) : null}
                        {canWithdraw ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Withdraw ${transaction.currency} from ${wallet.name}`}
                            onPress={() =>
                              router.push({
                                pathname: "/(app)/withdraw-money",
                                params: {
                                  walletId: wallet.id,
                                  currency: transaction.currency,
                                  amount: (
                                    transaction.amount_minor / 100
                                  ).toFixed(2),
                                },
                              })
                            }
                            className="mt-2.5 h-8 flex-row items-center gap-1.5 self-start rounded-full border border-stash-light-border bg-stash-light-surface px-3 dark:border-stash-dark-border dark:bg-stash-dark-surface"
                            style={({ pressed }) => ({
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <SymbolView
                              name={{
                                ios: "arrow.up.right",
                                android: "north_east",
                                web: "north_east",
                              }}
                              tintColor={colors.primary}
                              size={13}
                              style={{ width: 13, height: 13 }}
                            />
                            <AppText
                              variant="title"
                              className="text-[11px] text-stash-light-primary dark:text-stash-dark-primary"
                            >
                              Withdraw
                            </AppText>
                          </Pressable>
                        ) : null}
                      </View>
                      <View className="max-w-[40%] shrink-0 pt-0.5">
                        <AppText
                          variant="title"
                          className={`text-right text-sm ${
                            isOutgoing
                              ? "text-stash-light-text dark:text-stash-dark-text"
                              : "text-stash-light-primary dark:text-stash-dark-primary"
                          }`}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.6}
                        >
                          {isOutgoing ? "-" : "+"}
                          {formatExactAmount(transaction.amount_minor)}{" "}
                          {transaction.currency}
                        </AppText>
                      </View>
                    </View>
                    {index < transactions.length - 1 ? (
                      <View className="ml-14 h-px bg-stash-light-border dark:bg-stash-dark-border" />
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}

          <View className="mt-6 gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete wallet"
              accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
              disabled={isDeleting}
              onPress={handleDeletePress}
              className="h-14 flex-row items-center justify-center gap-2 rounded-full border border-stash-light-danger bg-stash-light-surface dark:border-stash-dark-danger dark:bg-stash-dark-surface"
              style={({ pressed }) => ({
                opacity: isDeleting ? 0.5 : pressed ? 0.75 : 1,
              })}
            >
              {isDeleting ? (
                <ActivityIndicator color={colors.danger} />
              ) : (
                <>
                  <SymbolView
                    name={{ ios: "trash", android: "delete", web: "delete" }}
                    tintColor={colors.danger}
                    size={20}
                    style={{ width: 20, height: 20 }}
                  />
                  <AppText
                    variant="title"
                    className="text-base text-stash-light-danger dark:text-stash-dark-danger"
                  >
                    Delete wallet
                  </AppText>
                </>
              )}
            </Pressable>
            <AppText className="text-center text-xs text-stash-light-secondary dark:text-stash-dark-secondary">
              Removes this wallet and its balances from your account.
            </AppText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
