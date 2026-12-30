import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/providers/ToastProvider";
import { useSupabase } from "@/providers/SupabaseProvider";
import { useAppPalette } from "@/theme/use-app-palette";
import {
  getActiveWallets,
  getSavingsBalances,
  type WalletRecord,
} from "@/features/wallets/wallet-repository";
import { getWalletIcon } from "@/features/wallets/wallet-icons";
import { getWalletColorTheme } from "@/theme/wallet-colors";
import {
  formatCompactAmount,
  formatCurrencyAmount,
} from "@/features/money/money-format";
import { getDataVersion } from "@/features/sync/data-version";

export default function AppIndex() {
  const { session } = useSupabase();
  const { showToast } = useToast();
  const colors = useAppPalette();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [savingsBalances, setSavingsBalances] = useState<
    { currency: string; amountMinor: number }[]
  >([]);
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);
  const lastLoadedVersionRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);
  const displayName =
    session?.user.user_metadata?.display_name ||
    session?.user.email?.split("@")[0] ||
    "Saver";
  const selectedBalance =
    savingsBalances.find(
      (balance) => balance.currency === selectedCurrency,
    ) ?? savingsBalances[0];

  const loadWallets = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      const [activeWallets, balances] = await Promise.all([
        getActiveWallets(),
        getSavingsBalances(),
      ]);
      if (requestId !== requestIdRef.current) return;
      setWallets(activeWallets);
      setSavingsBalances(balances);
      setSelectedCurrency((current) => {
        if (balances.length === 0) return null;
        if (
          current &&
          balances.some((balance) => balance.currency === current)
        ) {
          return current;
        }
        return balances[0].currency;
      });
      lastLoadedVersionRef.current = getDataVersion();
    } catch {
      // Keep showing the last successfully loaded data if a refresh fails.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const currentVersion = getDataVersion();
      const isFirstLoad = lastLoadedVersionRef.current === null;
      if (!isFirstLoad && lastLoadedVersionRef.current === currentVersion) {
        return;
      }

      let isActive = true;
      if (isFirstLoad) {
        setIsLoadingWallets(true);
      }
      void loadWallets().finally(() => {
        if (isActive && isFirstLoad) {
          setIsLoadingWallets(false);
        }
      });
      return () => {
        isActive = false;
      };
    }, [loadWallets]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadWallets();
    setIsRefreshing(false);
  }, [loadWallets]);

  const performSignOut = useCallback(async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        showToast(error.message || "Could not sign out", "error");
        return;
      }
      router.replace("/(auth)/onboarding");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not sign out",
        "error",
      );
    } finally {
      setIsSigningOut(false);
    }
  }, [isSigningOut, showToast]);

  const handleSignOutPress = useCallback(() => {
    if (isSigningOut) return;
    if (Platform.OS === "web") {
      if (
        typeof globalThis.confirm === "function" &&
        globalThis.confirm("Are you sure you want to sign out of Stash?")
      ) {
        void performSignOut();
      }
      return;
    }
    Alert.alert(
      "Sign out",
      "Are you sure you want to sign out of Stash?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: () => void performSignOut(),
        },
      ],
    );
  }, [isSigningOut, performSignOut]);

  return (
    <LinearGradient
      colors={[colors.gradientStart, colors.gradientEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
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
            <View className="min-w-0 flex-1 gap-1">
              <AppText
                variant="caption"
                className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
              >
                Welcome back
              </AppText>
              <AppText
                variant="headline"
                className="text-[26px] leading-8 text-stash-light-text dark:text-stash-dark-text"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                Hi, {displayName}
              </AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
              disabled={isSigningOut}
              onPress={handleSignOutPress}
              className="h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
              style={({ pressed }) => ({
                opacity: isSigningOut ? 0.5 : pressed ? 0.75 : 1,
              })}
            >
              <SymbolView
                name={{
                  ios: "rectangle.portrait.and.arrow.right",
                  android: "logout",
                  web: "logout",
                }}
                tintColor={colors.secondaryText}
                size={20}
                style={{ width: 20, height: 20 }}
              />
            </Pressable>
          </View>

          <View className="mt-7">
            <AppText
              variant="caption"
              className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
            >
              Total savings
            </AppText>

            <AppText
              variant="headline"
              className="mt-1 text-[40px] leading-[46px] text-stash-light-text dark:text-stash-dark-text"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.4}
            >
              {formatCurrencyAmount(
                selectedBalance?.amountMinor ?? 0,
                selectedBalance?.currency,
              )}
            </AppText>

            {savingsBalances.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2 pr-5 pt-4"
              >
                {savingsBalances.map((balance) => {
                  const selected =
                    (selectedCurrency ?? savingsBalances[0]?.currency) ===
                    balance.currency;
                  return (
                    <Pressable
                      key={balance.currency}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Show ${balance.currency} balance`}
                      onPress={() => setSelectedCurrency(balance.currency)}
                      className={`h-10 flex-row items-center gap-1.5 rounded-full border px-4 ${
                        selected
                          ? "border-transparent bg-stash-light-primary dark:bg-stash-dark-primary"
                          : "border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                      }`}
                    >
                      <AppText
                        variant="title"
                        className={`text-xs ${
                          selected
                            ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                            : "text-stash-light-text dark:text-stash-dark-text"
                        }`}
                      >
                        {balance.currency}
                      </AppText>
                      <AppText
                        variant="caption"
                        className={`text-xs ${
                          selected
                            ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                            : "text-stash-light-secondary dark:text-stash-dark-secondary"
                        }`}
                        numberOfLines={1}
                      >
                        {formatCompactAmount(balance.amountMinor)}
                      </AppText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <AppText className="mt-3 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                Add money to a wallet to start tracking your savings.
              </AppText>
            )}
          </View>

          <View className="mt-7 flex-row gap-3">
            <View className="min-w-0 flex-1">
              <AppButton
                label="Add money"
                symbol={{
                  ios: "plus",
                  android: "add",
                  web: "add",
                }}
                onPress={() => router.push("/(app)/add-money")}
              />
            </View>
            <View className="min-w-0 flex-1">
              <AppButton
                label="Withdraw"
                variant="outlined"
                symbol={{
                  ios: "arrow.up.right",
                  android: "north_east",
                  web: "north_east",
                }}
                onPress={() => router.push("/(app)/withdraw-money")}
              />
            </View>
          </View>

          <View className="mt-3">
            <AppButton
              label="Transfer between wallets"
              variant="outlined"
              symbol={{
                ios: "arrow.left.arrow.right",
                android: "swap_horiz",
                web: "swap_horiz",
              }}
              onPress={() => router.push("/(app)/transfer-money")}
            />
          </View>

          <View className="mt-8">
            <View className="mb-4 flex-row items-center justify-between gap-3">
              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                <AppText
                  variant="title"
                  className="text-lg text-stash-light-text dark:text-stash-dark-text"
                >
                  My wallets
                </AppText>
                {wallets.length > 0 ? (
                  <View className="rounded-full bg-stash-light-subtle px-2.5 py-0.5 dark:bg-stash-dark-subtle">
                    <AppText
                      variant="caption"
                      className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                    >
                      {wallets.length}
                    </AppText>
                  </View>
                ) : null}
              </View>
              <View className="shrink-0 flex-row items-center gap-2">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View transaction history"
                  onPress={() => router.push("/(app)/history")}
                  className="h-11 flex-row items-center gap-1.5 rounded-full border border-stash-light-border bg-stash-light-surface px-3.5 dark:border-stash-dark-border dark:bg-stash-dark-surface"
                  style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
                >
                  <SymbolView
                    name={{
                      ios: "clock.arrow.circlepath",
                      android: "history",
                      web: "history",
                    }}
                    tintColor={colors.text}
                    size={18}
                    style={{ width: 18, height: 18 }}
                  />
                  <AppText
                    variant="title"
                    className="text-sm text-stash-light-text dark:text-stash-dark-text"
                  >
                    History
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Create wallet"
                  className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stash-light-primary dark:bg-stash-dark-primary"
                  onPress={() => router.push("/(app)/create-wallet")}
                >
                  <SymbolView
                    name={{
                      ios: "plus",
                      android: "add",
                      web: "add",
                    }}
                    tintColor={colors.textOnPrimary}
                    size={22}
                    style={{ width: 22, height: 22 }}
                  />
                </Pressable>
              </View>
            </View>

            {isLoadingWallets ? (
              <View className="gap-3">
                <Skeleton className="h-20 w-full rounded-[24px]" />
                <Skeleton className="h-20 w-full rounded-[24px]" />
              </View>
            ) : wallets.length === 0 ? (
              <EmptyState
                title="No savings wallets yet"
                description="Create your first wallet to start tracking progress toward your goals."
                actionLabel="Create wallet"
                onAction={() => router.push("/(app)/create-wallet")}
              />
            ) : (
              <View className="gap-3">
                {wallets.map((wallet) => {
                  const walletTheme = getWalletColorTheme(wallet.color, {
                    background: colors.subtleFill,
                    foreground: colors.primary,
                  });
                  return (
                    <Pressable
                      key={wallet.id}
                      accessibilityRole="button"
                      className="flex-row items-center gap-4 rounded-[24px] border border-stash-light-border bg-stash-light-surface p-4 dark:border-stash-dark-border dark:bg-stash-dark-surface"
                      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
                      onPress={() =>
                        router.push({
                          pathname: "/(app)/wallet/[walletId]",
                          params: { walletId: wallet.id },
                        })
                      }
                    >
                      <View
                        className="h-12 w-12 shrink-0 items-center justify-center rounded-[16px]"
                        style={{
                          backgroundColor: walletTheme.background,
                        }}
                      >
                        <SymbolView
                          name={getWalletIcon(wallet.icon)}
                          tintColor={walletTheme.foreground}
                          size={24}
                          style={{ width: 24, height: 24 }}
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <AppText
                          variant="title"
                          className="text-base text-stash-light-text dark:text-stash-dark-text"
                          numberOfLines={1}
                        >
                          {wallet.name}
                        </AppText>
                        <View className="mt-1 flex-row items-center gap-1.5">
                          {wallet.target_amount && wallet.target_currency ? (
                            <>
                              <View className="h-1.5 w-1.5 shrink-0 rounded-full bg-stash-light-primary dark:bg-stash-dark-primary" />
                              <AppText
                                className="min-w-0 flex-1 text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.75}
                              >
                                Target{" "}
                                {formatCompactAmount(wallet.target_amount)}{" "}
                                {wallet.target_currency}
                              </AppText>
                            </>
                          ) : (
                            <AppText className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                              No target
                            </AppText>
                          )}
                        </View>
                      </View>
                      <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                        <SymbolView
                          name={{
                            ios: "chevron.right",
                            android: "chevron_right",
                            web: "chevron_right",
                          }}
                          tintColor={colors.secondaryText}
                          size={18}
                          style={{ width: 18, height: 18 }}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
