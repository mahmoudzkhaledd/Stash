import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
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
  getArchivedWallets,
  restoreWallet,
  type WalletRecord,
} from "@/features/wallets/wallet-repository";
import { getWalletIcon } from "@/features/wallets/wallet-icons";
import { useToast } from "@/providers/ToastProvider";
import { useAppPalette } from "@/theme/use-app-palette";
import { getWalletColorTheme } from "@/theme/wallet-colors";

function formatArchivedDate(value: string | null) {
  if (!value) return "Archived";
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return "Archived";
  return `Archived ${timestamp.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export default function ArchivedWalletsScreen() {
  const colors = useAppPalette();
  const { showToast } = useToast();
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [restoringWalletId, setRestoringWalletId] = useState<string | null>(
    null,
  );
  const [loadError, setLoadError] = useState("");

  const loadWallets = useCallback(async () => {
    setLoadError("");
    try {
      setWallets(await getArchivedWallets());
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load archived wallets",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadWallets();
    }, [loadWallets]),
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadWallets();
    setIsRefreshing(false);
  }, [loadWallets]);

  const handleRestore = async (wallet: WalletRecord) => {
    if (restoringWalletId) return;
    setRestoringWalletId(wallet.id);
    try {
      await restoreWallet(wallet.id);
      setWallets((current) => current.filter((item) => item.id !== wallet.id));
      showToast(`${wallet.name} restored`, "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Could not restore wallet",
        "error",
      );
    } finally {
      setRestoringWalletId(null);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-stash-light-surface dark:bg-stash-dark-surface">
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
        <AppText className="text-sm leading-5 text-stash-light-secondary dark:text-stash-dark-secondary">
          Archived wallets are hidden from your totals. Restore one to bring it
          back with its balances and history.
        </AppText>

        {isLoading ? (
          <View className="mt-5 gap-3">
            <Skeleton className="h-24 w-full rounded-[20px]" />
            <Skeleton className="h-24 w-full rounded-[20px]" />
          </View>
        ) : loadError ? (
          <View className="mt-6 gap-3">
            <AppText className="text-sm text-stash-light-danger dark:text-stash-dark-danger">
              {loadError}
            </AppText>
            <AppButton
              label="Try again"
              variant="outlined"
              onPress={() => {
                setIsLoading(true);
                void loadWallets();
              }}
            />
          </View>
        ) : wallets.length === 0 ? (
          <View className="mt-6">
            <EmptyState
              title="No archived wallets"
              description="Wallets you archive will be saved here so you can restore them later."
            />
          </View>
        ) : (
          <View className="mt-5 overflow-hidden rounded-[24px] border border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface">
            {wallets.map((wallet, index) => {
              const walletTheme = getWalletColorTheme(wallet.color, {
                background: colors.subtleFill,
                foreground: colors.primary,
              });
              const isRestoring = restoringWalletId === wallet.id;
              return (
                <View key={wallet.id}>
                  <View className="flex-row items-center gap-3 px-4 py-4">
                    <View
                      className="h-12 w-12 shrink-0 items-center justify-center rounded-[16px]"
                      style={{ backgroundColor: walletTheme.background }}
                    >
                      <SymbolView
                        name={getWalletIcon(wallet.icon)}
                        tintColor={walletTheme.foreground}
                        size={22}
                        style={{ width: 22, height: 22 }}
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
                      <AppText
                        className="mt-0.5 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                        numberOfLines={1}
                      >
                        {formatArchivedDate(wallet.archived_at)}
                        {wallet.target_amount && wallet.target_currency
                          ? ` · Target ${wallet.target_currency}`
                          : ""}
                      </AppText>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Restore ${wallet.name}`}
                      accessibilityState={{ disabled: Boolean(restoringWalletId), busy: isRestoring }}
                      disabled={Boolean(restoringWalletId)}
                      onPress={() => void handleRestore(wallet)}
                      className="h-11 shrink-0 flex-row items-center gap-1.5 rounded-full border border-stash-light-border bg-stash-light-background px-3 dark:border-stash-dark-border dark:bg-stash-dark-background"
                      style={({ pressed }) => ({
                        opacity: restoringWalletId && !isRestoring ? 0.5 : pressed ? 0.75 : 1,
                      })}
                    >
                      {isRestoring ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <SymbolView
                          name={{
                            ios: "arrow.uturn.backward",
                            android: "restore",
                            web: "restore",
                          }}
                          tintColor={colors.primary}
                          size={16}
                          style={{ width: 16, height: 16 }}
                        />
                      )}
                      <AppText
                        variant="title"
                        className="text-xs text-stash-light-text dark:text-stash-dark-text"
                      >
                        Restore
                      </AppText>
                    </Pressable>
                  </View>
                  {index < wallets.length - 1 ? (
                    <View className="ml-[76px] h-px bg-stash-light-border dark:bg-stash-dark-border" />
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
