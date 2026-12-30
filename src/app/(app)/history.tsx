import { useCallback, useMemo, useState } from "react";
import { router, useFocusEffect } from "expo-router";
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
import { formatExactAmount } from "@/features/money/money-format";
import {
  getTransactionHistory,
  type HistoryTransactionRecord,
} from "@/features/wallets/wallet-repository";
import { getWalletIcon } from "@/features/wallets/wallet-icons";
import { useAppPalette } from "@/theme/use-app-palette";
import { getWalletColorTheme } from "@/theme/wallet-colors";

function getTransactionLabel(transaction: HistoryTransactionRecord) {
  switch (transaction.type) {
    case "deposit":
      return "Deposit";
    case "withdrawal":
      return "Withdrawal";
    case "transfer_out":
      return "Transfer out";
    case "transfer_in":
      return "Transfer in";
    default:
      return "Reversal";
  }
}

function formatTransactionDate(value: string) {
  const date = new Date(value);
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

export default function HistoryScreen() {
  const colors = useAppPalette();
  const [transactions, setTransactions] = useState<HistoryTransactionRecord[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);

  const loadHistory = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setLoadError("");
    try {
      const nextTransactions = await getTransactionHistory();
      setTransactions(nextTransactions);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Could not load transaction history",
      );
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadHistory(false);
    setIsRefreshing(false);
  }, [loadHistory]);

  const walletFilters = useMemo(() => {
    const wallets = new Map<
      string,
      { id: string; name: string; color: string | null }
    >();
    for (const transaction of transactions) {
      if (!wallets.has(transaction.wallet_id)) {
        wallets.set(transaction.wallet_id, {
          id: transaction.wallet_id,
          name: transaction.wallet_name ?? "Wallet",
          color: transaction.wallet_color,
        });
      }
    }
    return Array.from(wallets.values());
  }, [transactions]);

  const filteredTransactions = selectedWalletId
    ? transactions.filter(
        (transaction) => transaction.wallet_id === selectedWalletId,
      )
    : transactions;

  return (
    <SafeAreaView
      edges={["bottom"]}
      className="flex-1 bg-stash-light-surface dark:bg-stash-dark-surface"
    >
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
        {isLoading ? (
          <View className="gap-5">
            <View className="gap-2">
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-8 w-52 rounded-full" />
              <Skeleton className="h-4 w-64 rounded-full" />
            </View>
            <View className="flex-row gap-2">
              <Skeleton className="h-10 w-24 rounded-full" />
              <Skeleton className="h-10 w-32 rounded-full" />
              <Skeleton className="h-10 w-28 rounded-full" />
            </View>
            <View className="gap-1">
              <Skeleton className="h-16 w-full rounded-[18px]" />
              <Skeleton className="h-16 w-full rounded-[18px]" />
              <Skeleton className="h-16 w-full rounded-[18px]" />
              <Skeleton className="h-16 w-full rounded-[18px]" />
            </View>
          </View>
        ) : loadError ? (
          <View className="mt-6 items-center gap-4 py-4">
            <View className="items-center gap-2">
              <AppText
                variant="title"
                className="text-lg text-stash-light-text dark:text-stash-dark-text"
              >
                Could not load history
              </AppText>
              <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                {loadError}
              </AppText>
            </View>
            <AppButton
              label="Try again"
              variant="outlined"
              onPress={() => void loadHistory()}
            />
          </View>
        ) : transactions.length === 0 ? (
          <View className="mt-6">
            <EmptyState
              title="No transactions yet"
              description="Deposits, withdrawals, and transfers across your wallets will appear here."
              actionLabel="Add money"
              onAction={() => router.push("/(app)/add-money")}
            />
          </View>
        ) : (
          <>
            <View className="gap-1">
              <AppText
                variant="caption"
                className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
              >
                Across {walletFilters.length}{" "}
                {walletFilters.length === 1 ? "wallet" : "wallets"}
              </AppText>
              <AppText
                variant="headline"
                className="text-[28px] leading-9 text-stash-light-text dark:text-stash-dark-text"
              >
                {filteredTransactions.length}{" "}
                {filteredTransactions.length === 1
                  ? "transaction"
                  : "transactions"}
              </AppText>
              <AppText className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                Deposits, withdrawals, and transfers in one place.
              </AppText>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2 pr-5 pt-5"
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedWalletId === null }}
                onPress={() => setSelectedWalletId(null)}
                className={`h-10 flex-row items-center rounded-full border px-4 ${
                  selectedWalletId === null
                    ? "border-transparent bg-stash-light-primary dark:bg-stash-dark-primary"
                    : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
                }`}
              >
                <AppText
                  variant="title"
                  className={`text-xs ${
                    selectedWalletId === null
                      ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                      : "text-stash-light-text dark:text-stash-dark-text"
                  }`}
                >
                  All wallets
                </AppText>
              </Pressable>
              {walletFilters.map((wallet) => {
                const selected = selectedWalletId === wallet.id;
                return (
                  <Pressable
                    key={wallet.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedWalletId(wallet.id)}
                    className={`h-10 flex-row items-center gap-2 rounded-full border px-4 ${
                      selected
                        ? "border-transparent bg-stash-light-primary dark:bg-stash-dark-primary"
                        : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
                    }`}
                  >
                    <View
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: wallet.color ?? colors.primary,
                      }}
                    />
                    <AppText
                      variant="title"
                      className={`max-w-[140px] text-xs ${
                        selected
                          ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                          : "text-stash-light-text dark:text-stash-dark-text"
                      }`}
                      numberOfLines={1}
                    >
                      {wallet.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View className="mt-4">
              {filteredTransactions.map((transaction, index) => {
                const isOutgoing =
                  transaction.type === "withdrawal" ||
                  transaction.type === "transfer_out";
                const isRejected = transaction.status === "rejected";
                const transactionLabel = getTransactionLabel(transaction);
                const walletTheme = getWalletColorTheme(
                  transaction.wallet_color,
                  {
                    background: colors.subtleFill,
                    foreground: colors.primary,
                  },
                );
                return (
                  <View key={transaction.id}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${transactionLabel} in ${transaction.wallet_name ?? "wallet"}`}
                      onPress={() =>
                        router.push({
                          pathname: "/(app)/wallet/[walletId]",
                          params: { walletId: transaction.wallet_id },
                        })
                      }
                      className="flex-row items-start gap-3 py-4"
                      style={({ pressed }) => ({
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <View
                        className="h-11 w-11 shrink-0 items-center justify-center rounded-[14px]"
                        style={{ backgroundColor: walletTheme.background }}
                      >
                        <SymbolView
                          name={getWalletIcon(
                            transaction.wallet_icon ?? "emergency",
                          )}
                          tintColor={walletTheme.foreground}
                          size={21}
                          style={{ width: 21, height: 21 }}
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
                          {transaction.wallet_name ?? "Wallet"} ·{" "}
                          {formatTransactionDate(transaction.created_at)}
                        </AppText>
                        {transaction.note ? (
                          <AppText
                            className="mt-1 text-xs leading-4 text-stash-light-secondary dark:text-stash-dark-secondary"
                            numberOfLines={2}
                          >
                            {transaction.note}
                          </AppText>
                        ) : null}
                      </View>
                      <View className="max-w-[38%] shrink-0 pt-0.5">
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
                    </Pressable>
                    {index < filteredTransactions.length - 1 ? (
                      <View className="ml-14 h-px bg-stash-light-border dark:bg-stash-dark-border" />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
