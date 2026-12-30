import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppDropdown } from "@/components/ui/app-dropdown";
import { AppText } from "@/components/ui/app-text";
import { AppTextInput } from "@/components/ui/app-text-input";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/providers/ToastProvider";
import { useAppPalette } from "@/theme/use-app-palette";
import { formatExactAmount } from "@/features/money/money-format";
import { transferBetweenWallets } from "@/features/money/money-repository";
import {
  parseMinorAmount,
  validateTransfer,
} from "@/features/money/money-validation";
import {
  getActiveWallets,
  getWalletBalances,
  type WalletBalanceRecord,
  type WalletRecord,
} from "@/features/wallets/wallet-repository";

const quickPercents = [25, 50, 75, 100] as const;

export default function TransferMoneyScreen() {
  const { walletId } = useLocalSearchParams<{ walletId?: string }>();
  const requestedFromId = typeof walletId === "string" ? walletId : "";
  const colors = useAppPalette();
  const { showToast } = useToast();
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);
  const [walletsError, setWalletsError] = useState("");
  const [selectedFromId, setSelectedFromId] = useState(requestedFromId);
  const [selectedToId, setSelectedToId] = useState("");
  const [balances, setBalances] = useState<WalletBalanceRecord[]>([]);
  const [isLoadingBalances, setIsLoadingBalances] = useState(false);
  const [balancesError, setBalancesError] = useState("");
  const [currency, setCurrency] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    fromWallet?: string;
    toWallet?: string;
    currency?: string;
    amount?: string;
    note?: string;
  }>({});
  const balanceRequestRef = useRef(0);
  const selectedFromIdRef = useRef(requestedFromId);

  const loadBalances = useCallback(async (nextWalletId: string) => {
    const requestId = ++balanceRequestRef.current;
    setBalances([]);
    setBalancesError("");
    setIsLoadingBalances(true);
    try {
      const nextBalances = await getWalletBalances(nextWalletId);
      if (requestId !== balanceRequestRef.current) return;
      setBalances(nextBalances);
      setCurrency((current) =>
        current &&
        nextBalances.some(
          (balance) =>
            balance.currency === current && balance.amount_minor > 0,
        )
          ? current
          : null,
      );
    } catch (error) {
      if (requestId !== balanceRequestRef.current) return;
      setBalancesError(
        error instanceof Error
          ? error.message
          : "Could not load wallet balances",
      );
    } finally {
      if (requestId === balanceRequestRef.current) {
        setIsLoadingBalances(false);
      }
    }
  }, []);

  const loadWallets = useCallback(async () => {
    setIsLoadingWallets(true);
    setWalletsError("");
    try {
      const nextWallets = await getActiveWallets();
      setWallets(nextWallets);
      const current = selectedFromIdRef.current;
      const nextSelected = nextWallets.some((wallet) => wallet.id === current)
        ? current
        : "";
      selectedFromIdRef.current = nextSelected;
      setSelectedFromId(nextSelected);
      setSelectedToId((currentTo) =>
        currentTo &&
        currentTo !== nextSelected &&
        nextWallets.some((wallet) => wallet.id === currentTo)
          ? currentTo
          : "",
      );
      if (nextSelected) {
        await loadBalances(nextSelected);
      } else {
        balanceRequestRef.current += 1;
        setBalances([]);
        setBalancesError("");
        setIsLoadingBalances(false);
        setCurrency(null);
        setAmount("");
        setNote("");
        setErrors({});
      }
    } catch (error) {
      setWalletsError(
        error instanceof Error ? error.message : "Could not load wallets",
      );
    } finally {
      setIsLoadingWallets(false);
    }
  }, [loadBalances]);

  useFocusEffect(
    useCallback(() => {
      void loadWallets();
    }, [loadWallets]),
  );

  const handleFromChange = (nextWalletId: string) => {
    selectedFromIdRef.current = nextWalletId;
    setSelectedFromId(nextWalletId);
    setSelectedToId((current) =>
      current === nextWalletId ? "" : current,
    );
    setCurrency(null);
    setAmount("");
    setNote("");
    setErrors({});
    void loadBalances(nextWalletId);
  };

  const handleToChange = (nextWalletId: string) => {
    setSelectedToId(nextWalletId);
    setErrors((current) => ({ ...current, toWallet: undefined }));
  };

  const transferableBalances = balances.filter(
    (balance) => balance.amount_minor > 0,
  );
  const availableMinor = currency
    ? (balances.find((balance) => balance.currency === currency)
        ?.amount_minor ?? null)
    : null;
  const parsedAmountMinor = parseMinorAmount(amount);
  const validation = validateTransfer({
    fromWalletId: selectedFromId || null,
    toWalletId: selectedToId || null,
    currency,
    amount,
    availableMinor,
    note,
  });
  const validationErrors = validation.success ? {} : validation.errors;
  const amountError =
    (amount.trim().length > 0 ? validationErrors.amount : undefined) ??
    errors.amount;
  const noteError = validationErrors.note ?? errors.note;
  const canSubmit = validation.success && !isSubmitting;
  const fromWallet = wallets.find((wallet) => wallet.id === selectedFromId);
  const destinationOptions = wallets.filter(
    (wallet) => wallet.id !== selectedFromId,
  );

  const applyQuickAmount = (percent: number) => {
    if (availableMinor === null) return;
    const nextMinor = Math.floor((availableMinor * percent) / 100);
    setAmount((nextMinor / 100).toFixed(2));
    setErrors((current) => ({ ...current, amount: undefined }));
  };

  const onSubmit = async () => {
    if (!validation.success) {
      setErrors(validation.errors);
      showToast("Check the transfer details", "error");
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      await transferBetweenWallets({
        fromWalletId: validation.fromWalletId,
        toWalletId: validation.toWalletId,
        currency: validation.currency,
        amountMinor: validation.amountMinor,
        note: validation.note,
      });
      showToast("Money transferred successfully", "success");
      setAmount("");
      setNote("");
      router.back();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not transfer money";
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
        contentContainerClassName="px-5 pb-32 pt-2"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        bounces={false}
      >
        <View className="gap-1">
          <AppText
            variant="headline"
            className="text-3xl text-stash-light-text dark:text-stash-dark-text"
          >
            Transfer money
          </AppText>
          <AppText className="text-base text-stash-light-secondary dark:text-stash-dark-secondary">
            Move savings between your wallets in the same currency.
          </AppText>
        </View>

        {isLoadingWallets ? (
          <View className="mt-6 gap-4">
            <Skeleton className="h-28 w-full rounded-[24px]" />
            <Skeleton className="h-28 w-full rounded-[24px]" />
            <Skeleton className="h-56 w-full rounded-[24px]" />
          </View>
        ) : walletsError ? (
          <View className="mt-6 items-center gap-4 py-4">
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
          <View className="mt-6">
            <EmptyState
              title="No wallets available"
              description="Create a wallet before transferring money."
              actionLabel="Create wallet"
              onAction={() => {
                router.push("/(app)/create-wallet");
              }}
            />
          </View>
        ) : wallets.length < 2 ? (
          <View className="mt-6">
            <EmptyState
              title="Add another wallet"
              description="Transfers need a source wallet and a destination wallet. Create one more to get started."
              actionLabel="Create wallet"
              onAction={() => {
                router.push("/(app)/create-wallet");
              }}
            />
          </View>
        ) : (
          <View className="mt-6 gap-6">
            <View className="gap-4">
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-accent dark:bg-stash-dark-accent">
                  <SymbolView
                    name={{
                      ios: "arrow.up.right",
                      android: "north_east",
                      web: "north_east",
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
                    From wallet
                  </AppText>
                  <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                    Choose where the money comes from.
                  </AppText>
                </View>
              </View>

              <AppDropdown
                label="Source wallet"
                placeholder="Choose a wallet"
                value={selectedFromId || null}
                options={wallets.map((wallet) => ({
                  value: wallet.id,
                  label: wallet.name,
                }))}
                onChange={handleFromChange}
              />
              {errors.fromWallet ? (
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-danger dark:text-stash-dark-danger"
                >
                  {errors.fromWallet}
                </AppText>
              ) : null}
            </View>

            <View className="h-px bg-stash-light-border dark:bg-stash-dark-border" />

            <View className="gap-4">
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
                  <SymbolView
                    name={{
                      ios: "arrow.down.left",
                      android: "south_west",
                      web: "south_west",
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
                    To wallet
                  </AppText>
                  <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                    Choose where the money should go.
                  </AppText>
                </View>
              </View>

              <AppDropdown
                label="Destination wallet"
                placeholder="Choose a wallet"
                value={selectedToId || null}
                options={destinationOptions.map((wallet) => ({
                  value: wallet.id,
                  label: wallet.name,
                }))}
                onChange={handleToChange}
              />
              {errors.toWallet ? (
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-danger dark:text-stash-dark-danger"
                >
                  {errors.toWallet}
                </AppText>
              ) : null}
            </View>

            {!selectedFromId ? (
              <View className="items-center gap-2.5 px-3 py-4">
                <View className="h-11 w-11 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                  <SymbolView
                    name={{
                      ios: "wallet.pass",
                      android: "account_balance_wallet",
                      web: "account_balance_wallet",
                    }}
                    tintColor={colors.primary}
                    size={22}
                    style={{ width: 22, height: 22 }}
                  />
                </View>
                <AppText className="text-center text-sm leading-5 text-stash-light-secondary dark:text-stash-dark-secondary">
                  Choose a source wallet to see the available balance for each
                  currency.
                </AppText>
              </View>
            ) : isLoadingBalances ? (
              <View className="gap-4">
                <Skeleton className="h-36 w-full rounded-[24px]" />
                <Skeleton className="h-56 w-full rounded-[24px]" />
              </View>
            ) : balancesError ? (
              <View className="gap-4 py-2">
                <View className="items-center gap-2">
                  <AppText
                    variant="title"
                    className="text-lg text-stash-light-text dark:text-stash-dark-text"
                  >
                    Could not load balances
                  </AppText>
                  <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                    {balancesError}
                  </AppText>
                </View>
                <AppButton
                  label="Try again"
                  variant="outlined"
                  onPress={() => void loadBalances(selectedFromId)}
                />
              </View>
            ) : transferableBalances.length === 0 ? (
              <EmptyState
                title="No available balance"
                description="This wallet has no funds to transfer. Add money to this wallet first."
                actionLabel="Add money"
                onAction={() => {
                  router.push({
                    pathname: "/(app)/add-money",
                    params: { walletId: selectedFromId },
                  });
                }}
              />
            ) : (
              <>
                <View className="h-px bg-stash-light-border dark:bg-stash-dark-border" />

                <View className="gap-4">
                  <View className="flex-row items-center gap-3">
                    <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
                      <SymbolView
                        name={{
                          ios: "arrow.left.arrow.right.circle",
                          android: "currency_exchange",
                          web: "currency_exchange",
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
                        Currency
                      </AppText>
                      <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                        Only currencies with a positive balance can be
                        transferred.
                      </AppText>
                    </View>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerClassName="gap-3 pr-5"
                  >
                    {transferableBalances.map((balance) => {
                      const selected = currency === balance.currency;
                      return (
                        <Pressable
                          key={balance.currency}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Transfer ${balance.currency}, available ${formatExactAmount(balance.amount_minor)}`}
                          onPress={() => {
                            setCurrency(balance.currency);
                            setAmount("");
                            setErrors((current) => ({
                              ...current,
                              currency: undefined,
                              amount: undefined,
                            }));
                          }}
                          className={`w-[172px] gap-3 rounded-[20px] border p-4 ${
                            selected
                              ? "border-stash-light-primary bg-stash-light-subtle dark:border-stash-dark-primary dark:bg-stash-dark-subtle"
                              : "border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                          }`}
                        >
                          <View className="flex-row items-center justify-between gap-2">
                            <View
                              className={`h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                                selected
                                  ? "bg-stash-light-primary dark:bg-stash-dark-primary"
                                  : "bg-stash-light-subtle dark:bg-stash-dark-subtle"
                              }`}
                            >
                              <AppText
                                variant="title"
                                className={`text-xs ${
                                  selected
                                    ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                                    : "text-stash-light-primary dark:text-stash-dark-primary"
                                }`}
                              >
                                {balance.currency}
                              </AppText>
                            </View>
                            {selected ? (
                              <SymbolView
                                name={{
                                  ios: "checkmark.circle.fill",
                                  android: "check_circle",
                                  web: "check_circle",
                                }}
                                tintColor={colors.primary}
                                size={22}
                                style={{ width: 22, height: 22 }}
                              />
                            ) : null}
                          </View>
                          <View>
                            <AppText
                              variant="caption"
                              className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                            >
                              Available balance
                            </AppText>
                            <AppText
                              variant="title"
                              className="mt-0.5 text-base text-stash-light-text dark:text-stash-dark-text"
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.6}
                            >
                              {formatExactAmount(balance.amount_minor)}
                            </AppText>
                          </View>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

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
                        Transfer details
                      </AppText>
                      <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                        {currency && availableMinor !== null
                          ? `${formatExactAmount(availableMinor)} ${currency} available${fromWallet ? ` in ${fromWallet.name}` : ""}`
                          : "Select a currency above to enter an amount."}
                      </AppText>
                    </View>
                  </View>

                  <AppTextInput
                    label="Amount"
                    placeholder="0.00"
                    value={amount}
                    onChangeText={(value) => {
                      setAmount(value);
                      if (errors.amount) {
                        setErrors((current) => ({
                          ...current,
                          amount: undefined,
                        }));
                      }
                    }}
                    keyboardType="decimal-pad"
                    editable={Boolean(currency)}
                    error={amountError}
                    leadingSymbol={{
                      ios: "dollarsign.circle",
                      android: "savings",
                      web: "savings",
                    }}
                  />

                  {currency && availableMinor !== null ? (
                    <View className="flex-row gap-2">
                      {quickPercents.map((percent) => (
                        <Pressable
                          key={percent}
                          accessibilityRole="button"
                          accessibilityLabel={
                            percent === 100
                              ? "Transfer full balance"
                              : `Transfer ${percent} percent`
                          }
                          onPress={() => applyQuickAmount(percent)}
                          className="h-11 flex-1 items-center justify-center rounded-full border border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                          style={({ pressed }) => ({
                            opacity: pressed ? 0.75 : 1,
                          })}
                        >
                          <AppText
                            variant="caption"
                            className="text-sm text-stash-light-text dark:text-stash-dark-text"
                          >
                            {percent === 100 ? "Max" : `${percent}%`}
                          </AppText>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}

                  {currency &&
                  availableMinor !== null &&
                  parsedAmountMinor !== null ? (
                    <View
                      className={`flex-row items-center justify-between rounded-[16px] border px-4 py-3 ${
                        parsedAmountMinor > availableMinor
                          ? "border-stash-light-danger bg-stash-light-surface dark:border-stash-dark-danger dark:bg-stash-dark-surface"
                          : "border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface"
                      }`}
                    >
                      <AppText
                        variant="caption"
                        className="shrink-0 text-sm text-stash-light-secondary dark:text-stash-dark-secondary"
                      >
                        {parsedAmountMinor > availableMinor
                          ? "Exceeds balance by"
                          : "Remaining after transfer"}
                      </AppText>
                      <AppText
                        variant="title"
                        className={`ml-3 min-w-0 flex-1 text-right ${
                          parsedAmountMinor > availableMinor
                            ? "text-stash-light-danger dark:text-stash-dark-danger"
                            : "text-stash-light-text dark:text-stash-dark-text"
                        }`}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.6}
                      >
                        {currency}{" "}
                        {formatExactAmount(
                          parsedAmountMinor > availableMinor
                            ? parsedAmountMinor - availableMinor
                            : availableMinor - parsedAmountMinor,
                        )}
                      </AppText>
                    </View>
                  ) : null}

                  <AppTextInput
                    label="Note (optional)"
                    placeholder="e.g. Moving to vacation fund"
                    value={note}
                    onChangeText={(value) => {
                      setNote(value);
                      if (errors.note) {
                        setErrors((current) => ({
                          ...current,
                          note: undefined,
                        }));
                      }
                    }}
                    maxLength={500}
                    editable={Boolean(currency)}
                    error={noteError}
                  />
                </View>

                <AppButton
                  label="Transfer money"
                  isLoading={isSubmitting}
                  disabled={!canSubmit}
                  symbol={{
                    ios: "arrow.left.arrow.right",
                    android: "swap_horiz",
                    web: "swap_horiz",
                  }}
                  onPress={() => void onSubmit()}
                />
              </>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
