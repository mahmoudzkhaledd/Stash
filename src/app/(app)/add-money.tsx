import { useCallback, useRef, useState } from "react";
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { AppTextInput } from "@/components/ui/app-text-input";
import { AppDropdown } from "@/components/ui/app-dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/providers/ToastProvider";
import { useAppPalette } from "@/theme/use-app-palette";
import {
  getActiveWallets,
  type WalletRecord,
} from "@/features/wallets/wallet-repository";
import { addMoneyBatch } from "@/features/money/money-repository";
import { formatExactAmount } from "@/features/money/money-format";
import { getWalletIcon } from "@/features/wallets/wallet-icons";
import {
  parseMinorAmount,
  validateMoneyBatch,
  type AllocationDraft,
} from "@/features/money/money-validation";

const currencies = ["EGP", "USD", "EUR", "GBP", "AED", "SAR"];

export default function AddMoneyScreen() {
  const { walletId } = useLocalSearchParams<{ walletId?: string }>();
  const requestedWalletId = typeof walletId === "string" ? walletId : "";
  const colors = useAppPalette();
  const { showToast } = useToast();
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);
  const [walletsError, setWalletsError] = useState("");
  const [currency, setCurrency] = useState<string | null>(null);
  const [total, setTotal] = useState("");
  const [note, setNote] = useState("");
  const [allocations, setAllocations] = useState<AllocationDraft[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    currency?: string;
    total?: string;
    allocations?: string;
    note?: string;
  }>({});
  const didPreselectRef = useRef(false);

  const loadWallets = useCallback(async () => {
    setIsLoadingWallets(true);
    setWalletsError("");
    try {
      const nextWallets = await getActiveWallets();
      setWallets(nextWallets);
      if (!didPreselectRef.current) {
        didPreselectRef.current = true;
        const requestedWallet = requestedWalletId
          ? nextWallets.find((wallet) => wallet.id === requestedWalletId)
          : undefined;
        if (
          requestedWallet &&
          currencies.includes(requestedWallet.display_currency)
        ) {
          setCurrency((current) => current ?? requestedWallet.display_currency);
        }
        setAllocations((current) =>
          current.length > 0
            ? current
            : [
                {
                  id: requestedWallet
                    ? `preset-${requestedWallet.id}`
                    : `initial-${Date.now()}`,
                  walletId: requestedWallet?.id ?? "",
                  amount: "",
                },
              ],
        );
      }

      const activeWalletIds = new Set(nextWallets.map((wallet) => wallet.id));
      setAllocations((current) =>
        current.map((allocation) =>
          allocation.walletId && !activeWalletIds.has(allocation.walletId)
            ? { ...allocation, walletId: "" }
            : allocation,
        ),
      );
    } catch (error) {
      setWalletsError(
        error instanceof Error ? error.message : "Could not load wallets",
      );
    } finally {
      setIsLoadingWallets(false);
    }
  }, [requestedWalletId]);

  useFocusEffect(
    useCallback(() => {
      void loadWallets();
    }, [loadWallets]),
  );

  const totalMinor = parseMinorAmount(total);
  const allocationTotalMinor = allocations.reduce((sum, allocation) => {
    return sum + (parseMinorAmount(allocation.amount) ?? 0);
  }, 0);
  const remainingMinor =
    totalMinor === null ? null : totalMinor - allocationTotalMinor;

  const addAllocation = () => {
    setAllocations((current) => [
      ...current,
      {
        id: `${Date.now()}-${current.length}`,
        walletId: "",
        amount: "",
      },
    ]);
  };

  const updateAllocation = (
    id: string,
    updates: Partial<AllocationDraft>,
  ) => {
    setAllocations((current) =>
      current.map((allocation) =>
        allocation.id === id ? { ...allocation, ...updates } : allocation,
      ),
    );
  };

  const removeAllocation = (id: string) => {
    setAllocations((current) =>
      current.filter((allocation) => allocation.id !== id),
    );
  };

  const validation = validateMoneyBatch(currency, total, allocations, note);
  const canSubmit = validation.success && !isSubmitting;

  const onSubmit = async () => {
    if (!validation.success) {
      setErrors(validation.errors);
      showToast("Check the allocation details", "error");
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      await addMoneyBatch({
        currency: currency!,
        totalMinor: validation.totalMinor,
        allocations: validation.allocations,
        note: validation.note,
      });
      showToast("Money added successfully", "success");
      setAllocations([]);
      setTotal("");
      setNote("");
      router.back();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not add money";
      showToast(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === "ios" ? 44 : 0}
      className="flex-1 bg-stash-light-surface dark:bg-stash-dark-surface"
    >
      <ScrollView
        contentContainerClassName="px-5 pb-32 pt-4"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        bounces={false}
      >
        {isLoadingWallets ? (
          <View className="mt-2 gap-4">
            <Skeleton className="h-40 w-full rounded-[24px]" />
            <Skeleton className="h-28 w-full rounded-[24px]" />
            <Skeleton className="h-52 w-full rounded-[24px]" />
          </View>
        ) : walletsError ? (
          <View className="mt-2 gap-4 rounded-[24px] border border-stash-light-border bg-stash-light-surface p-5 dark:border-stash-dark-border dark:bg-stash-dark-surface">
            <View className="items-center gap-2">
              <AppText
                variant="title"
                className="text-lg text-stash-light-text dark:text-stash-dark-text"
              >
                Could not load wallets
              </AppText>
              <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                {walletsError}
              </AppText>
            </View>
            <AppButton
              label="Try again"
              variant="outlined"
              onPress={() => void loadWallets()}
            />
          </View>
        ) : wallets.length === 0 ? (
          <View className="mt-2">
            <EmptyState
              title="No wallets available"
              description="Create a wallet before allocating money."
              actionLabel="Create wallet"
              onAction={() => {
                router.push("/(app)/create-wallet");
              }}
            />
          </View>
        ) : (
          <View className="mt-2 gap-6">
            <View className="gap-4">
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-accent dark:bg-stash-dark-accent">
                  <SymbolView
                    name={{
                      ios: "banknote",
                      android: "payments",
                      web: "payments",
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
                    Transaction currency
                  </AppText>
                  <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                    Choose the currency for this deposit.
                  </AppText>
                </View>
              </View>

              <View className="flex-row flex-wrap gap-2">
                {currencies.map((item) => {
                  const selected = currency === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setCurrency(item);
                        setErrors((current) => ({
                          ...current,
                          currency: undefined,
                        }));
                      }}
                      className={`h-11 min-w-[72px] items-center justify-center rounded-full border px-4 ${
                        selected
                          ? "border-transparent bg-stash-light-primary dark:bg-stash-dark-primary"
                          : "border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                      }`}
                    >
                      <AppText
                        variant="caption"
                        className={`text-sm ${
                          selected
                            ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                            : "text-stash-light-secondary dark:text-stash-dark-secondary"
                        }`}
                      >
                        {item}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
              {errors.currency ? (
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-danger dark:text-stash-dark-danger"
                >
                  {errors.currency}
                </AppText>
              ) : null}
            </View>

            <View className="h-px bg-stash-light-border dark:bg-stash-dark-border" />

            <View className="gap-4">
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
                  <SymbolView
                    name={{
                      ios: "square.and.pencil",
                      android: "edit_note",
                      web: "edit_note",
                    }}
                    tintColor={colors.primary}
                    size={20}
                    style={{ width: 20, height: 20 }}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <AppText
                    variant="title"
                    className="text-base text-stash-light-text dark:text-stash-dark-text"
                  >
                    Deposit details
                  </AppText>
                  <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                    Enter the total amount and an optional note.
                  </AppText>
                </View>
              </View>
              <AppTextInput
                label="Total amount"
                placeholder="0.00"
                value={total}
                onChangeText={setTotal}
                keyboardType="decimal-pad"
                editable={Boolean(currency)}
                error={errors.total}
                leadingSymbol={{
                  ios: "dollarsign.circle",
                  android: "savings",
                  web: "savings",
                }}
              />

              <AppTextInput
                label="Note (optional)"
                placeholder="e.g. Monthly salary savings"
                value={note}
                onChangeText={(value) => {
                  setNote(value);
                  if (errors.note) {
                    setErrors((current) => ({ ...current, note: undefined }));
                  }
                }}
                maxLength={500}
                multiline
                style={{ minHeight: 76, textAlignVertical: "top" }}
                error={errors.note}
              />

              {remainingMinor !== null ? (
                <View
                  className={`flex-row items-center justify-between rounded-[16px] border px-4 py-3 ${
                    remainingMinor === 0
                      ? "border-stash-light-primary bg-stash-light-subtle dark:border-stash-dark-primary dark:bg-stash-dark-subtle"
                      : remainingMinor < 0
                        ? "border-stash-light-danger bg-stash-light-surface dark:border-stash-dark-danger dark:bg-stash-dark-surface"
                        : "border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                  }`}
                >
                  <AppText
                    variant="caption"
                    className="shrink-0 text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                  >
                    {remainingMinor > 0
                      ? "Unallocated"
                      : remainingMinor < 0
                        ? "Over allocated"
                        : "Fully allocated"}
                  </AppText>
                  <AppText
                    variant="title"
                    className={`ml-3 min-w-0 flex-1 text-right ${
                      remainingMinor === 0
                        ? "text-stash-light-primary dark:text-stash-dark-primary"
                        : remainingMinor < 0
                          ? "text-stash-light-danger dark:text-stash-dark-danger"
                          : "text-stash-light-text dark:text-stash-dark-text"
                    }`}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  >
                    {currency} {formatExactAmount(Math.abs(remainingMinor))}
                  </AppText>
                </View>
              ) : null}
            </View>

            <View className="h-px bg-stash-light-border dark:bg-stash-dark-border" />

            <View className="gap-5">
              <View className="flex-row items-center justify-between gap-3">
                <View className="min-w-0 flex-1 flex-row items-center gap-3">
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
                    <SymbolView
                      name={{
                        ios: "square.stack.3d.up",
                        android: "account_balance_wallet",
                        web: "account_balance_wallet",
                      }}
                      tintColor={colors.primary}
                      size={20}
                      style={{ width: 20, height: 20 }}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <View className="flex-row items-center gap-2">
                      <AppText
                        variant="title"
                        className="text-base text-stash-light-text dark:text-stash-dark-text"
                      >
                        Allocations
                      </AppText>
                      {allocations.length > 0 ? (
                        <View className="rounded-full bg-stash-light-subtle px-2.5 py-0.5 dark:bg-stash-dark-subtle">
                          <AppText
                            variant="caption"
                            className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                          >
                            {allocations.length}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                    <AppText
                      className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                      numberOfLines={1}
                    >
                      Split the deposit across your wallets.
                    </AppText>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add allocation row"
                  onPress={addAllocation}
                  disabled={!currency}
                  className="h-10 shrink-0 flex-row items-center gap-1.5 rounded-full bg-stash-light-primary px-4 dark:bg-stash-dark-primary"
                  style={({ pressed }) => ({
                    opacity: !currency ? 0.4 : pressed ? 0.8 : 1,
                  })}
                >
                  <SymbolView
                    name={{ ios: "plus", android: "add", web: "add" }}
                    tintColor={colors.textOnPrimary}
                    size={18}
                    style={{ width: 18, height: 18 }}
                  />
                  <AppText
                    variant="title"
                    className="text-sm text-stash-light-primaryText dark:text-stash-dark-primaryText"
                  >
                    Add row
                  </AppText>
                </Pressable>
              </View>

              {allocations.length === 0 ? (
                <View className="items-center gap-3 px-3 py-8">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                    <SymbolView
                      name={{
                        ios: "square.stack.3d.up",
                        android: "account_balance_wallet",
                        web: "account_balance_wallet",
                      }}
                      tintColor={colors.primary}
                      size={22}
                      style={{ width: 22, height: 22 }}
                    />
                  </View>
                  <View className="items-center gap-1">
                    <AppText
                      variant="title"
                      className="text-sm text-stash-light-text dark:text-stash-dark-text"
                    >
                      No allocations yet
                    </AppText>
                    <AppText className="text-center text-sm leading-5 text-stash-light-secondary dark:text-stash-dark-secondary">
                      Tap Add row to split this deposit across your wallets.
                    </AppText>
                  </View>
                </View>
              ) : (
                <View className="gap-6">
                  {allocations.map((allocation, index) => {
                    const allocationMinor = parseMinorAmount(allocation.amount);
                    const sharePercent =
                      totalMinor && allocationMinor
                        ? Math.round((allocationMinor / totalMinor) * 100)
                        : null;
                    const isLast = index === allocations.length - 1;
                    return (
                      <View
                        key={allocation.id}
                        className={`gap-4 ${
                          isLast
                            ? ""
                            : "border-b border-stash-light-border pb-6 dark:border-stash-dark-border"
                        }`}
                      >
                        <View className="flex-row items-center justify-between gap-2">
                          <View className="min-w-0 flex-1 flex-row items-center gap-2">
                            <View className="h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stash-light-primary dark:bg-stash-dark-primary">
                              <AppText
                                variant="title"
                                className="text-xs text-stash-light-primaryText dark:text-stash-dark-primaryText"
                              >
                                {index + 1}
                              </AppText>
                            </View>
                            <AppText
                              variant="caption"
                              className="text-xs uppercase tracking-wide text-stash-light-secondary dark:text-stash-dark-secondary"
                              numberOfLines={1}
                            >
                              Allocation
                            </AppText>
                            {sharePercent !== null ? (
                              <View className="shrink-0 rounded-full bg-stash-light-subtle px-2 py-0.5 dark:bg-stash-dark-subtle">
                                <AppText
                                  variant="caption"
                                  className="text-[11px] text-stash-light-primary dark:text-stash-dark-primary"
                                >
                                  {sharePercent}%
                                </AppText>
                              </View>
                            ) : null}
                          </View>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Remove allocation ${index + 1}`}
                            onPress={() => removeAllocation(allocation.id)}
                            className="h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                            style={({ pressed }) => ({
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <SymbolView
                              name={{
                                ios: "trash",
                                android: "delete",
                                web: "delete",
                              }}
                              tintColor={colors.secondaryText}
                              size={18}
                              style={{ width: 18, height: 18 }}
                            />
                          </Pressable>
                        </View>

                        <AppDropdown
                          label="Wallet"
                          placeholder="Choose a wallet"
                          value={allocation.walletId || null}
                          presentation="bottom-sheet"
                          options={wallets.map((wallet) => ({
                            value: wallet.id,
                            label: wallet.name,
                            icon: getWalletIcon(wallet.icon),
                            disabled: allocations.some(
                              (otherAllocation) =>
                                otherAllocation.id !== allocation.id &&
                                otherAllocation.walletId === wallet.id,
                            ),
                          }))}
                          onChange={(nextWalletId) =>
                            updateAllocation(allocation.id, {
                              walletId: nextWalletId,
                            })
                          }
                        />

                        <AppTextInput
                          label="Amount"
                          placeholder="0.00"
                          value={allocation.amount}
                          onChangeText={(value) =>
                            updateAllocation(allocation.id, { amount: value })
                          }
                          keyboardType="decimal-pad"
                          editable={Boolean(currency)}
                        />
                      </View>
                    );
                  })}
                </View>
              )}

              {errors.allocations ? (
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-danger dark:text-stash-dark-danger"
                >
                  {errors.allocations}
                </AppText>
              ) : null}
            </View>

            <AppButton
              label="Add money"
              isLoading={isSubmitting}
              disabled={!canSubmit}
              symbol={{
                ios: "plus",
                android: "add",
                web: "add",
              }}
              onPress={() => void onSubmit()}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
