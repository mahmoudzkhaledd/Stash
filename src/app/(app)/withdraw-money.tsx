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
import { withdrawMoney } from "@/features/money/money-repository";
import {
  parseMinorAmount,
  validateWithdrawal,
} from "@/features/money/money-validation";
import {
  getActiveWallets,
  getWalletBalances,
  type WalletBalanceRecord,
  type WalletRecord,
} from "@/features/wallets/wallet-repository";

const quickPercents = [25, 50, 75, 100] as const;

export default function WithdrawMoneyScreen() {
  const {
    walletId,
    currency: requestedCurrencyParam,
    amount: requestedAmountParam,
  } = useLocalSearchParams<{
    walletId?: string;
    currency?: string;
    amount?: string;
  }>();
  const initialWalletId = typeof walletId === "string" ? walletId : "";
  const requestedCurrency =
    typeof requestedCurrencyParam === "string" ? requestedCurrencyParam : "";
  const requestedAmount =
    typeof requestedAmountParam === "string" ? requestedAmountParam : "";
  const colors = useAppPalette();
  const { showToast } = useToast();
  const [wallets, setWallets] = useState<WalletRecord[]>([]);
  const [isLoadingWallets, setIsLoadingWallets] = useState(true);
  const [walletsError, setWalletsError] = useState("");
  const [selectedWalletId, setSelectedWalletId] = useState(initialWalletId);
  const [balances, setBalances] = useState<WalletBalanceRecord[]>([]);
  const [isLoadingBalances, setIsLoadingBalances] = useState(false);
  const [balancesError, setBalancesError] = useState("");
  const [currency, setCurrency] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    currency?: string;
    amount?: string;
    note?: string;
  }>({});
  const balanceRequestRef = useRef(0);
  const selectedWalletIdRef = useRef(initialWalletId);
  const didApplyPrefillRef = useRef(false);

  const loadBalances = useCallback(
    async (nextWalletId: string) => {
      const requestId = ++balanceRequestRef.current;
      setBalances([]);
      setBalancesError("");
      setIsLoadingBalances(true);
      try {
        const nextBalances = await getWalletBalances(nextWalletId);
        if (requestId !== balanceRequestRef.current) return;
        setBalances(nextBalances);
        const shouldPrefill =
          !didApplyPrefillRef.current &&
          requestedCurrency.length > 0 &&
          nextBalances.some(
            (balance) =>
              balance.currency === requestedCurrency &&
              balance.amount_minor > 0,
          );
        didApplyPrefillRef.current = true;
        setCurrency((current) => {
          if (
            current &&
            nextBalances.some(
              (balance) =>
                balance.currency === current && balance.amount_minor > 0,
            )
          ) {
            return current;
          }
          return shouldPrefill ? requestedCurrency : null;
        });
        if (shouldPrefill && requestedAmount) {
          setAmount(requestedAmount);
        }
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
    },
    [requestedAmount, requestedCurrency],
  );

  const loadWallets = useCallback(async () => {
    setIsLoadingWallets(true);
    setWalletsError("");
    try {
      const nextWallets = await getActiveWallets();
      setWallets(nextWallets);
      const current = selectedWalletIdRef.current;
      const nextSelected = nextWallets.some((wallet) => wallet.id === current)
        ? current
        : "";
      selectedWalletIdRef.current = nextSelected;
      setSelectedWalletId(nextSelected);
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

  const handleWalletChange = (nextWalletId: string) => {
    selectedWalletIdRef.current = nextWalletId;
    setSelectedWalletId(nextWalletId);
    setCurrency(null);
    setAmount("");
    setNote("");
    setErrors({});
    void loadBalances(nextWalletId);
  };

  const withdrawableBalances = balances.filter(
    (balance) => balance.amount_minor > 0,
  );
  const availableMinor = currency
    ? (balances.find((balance) => balance.currency === currency)
        ?.amount_minor ?? null)
    : null;
  const parsedAmountMinor = parseMinorAmount(amount);
  const validation = validateWithdrawal({
    currency,
    amount,
    availableMinor,
    note,
  });
  const validationErrors: { currency?: string; amount?: string; note?: string } =
    validation.success ? {} : validation.errors;
  const amountError =
    (amount.trim().length > 0 ? validationErrors.amount : undefined) ??
    errors.amount;
  const noteError = validationErrors.note ?? errors.note;
  const canSubmit = validation.success && !isSubmitting;

  const applyQuickAmount = (percent: number) => {
    if (availableMinor === null) return;
    const nextMinor = Math.floor((availableMinor * percent) / 100);
    setAmount((nextMinor / 100).toFixed(2));
    setErrors((current) => ({ ...current, amount: undefined }));
  };

  const onSubmit = async () => {
    if (!validation.success) {
      setErrors(validation.errors);
      showToast("Check the withdrawal details", "error");
      return;
    }
    if (!selectedWalletId) return;

    setErrors({});
    setIsSubmitting(true);
    try {
      await withdrawMoney({
        walletId: selectedWalletId,
        currency: validation.currency,
        amountMinor: validation.amountMinor,
        note: validation.note,
      });
      showToast("Money withdrawn successfully", "success");
      setAmount("");
      setNote("");
      router.back();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not withdraw money";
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
            Withdraw money
          </AppText>
          <AppText className="text-base text-stash-light-secondary dark:text-stash-dark-secondary">
            Move funds out of a savings wallet without touching your other
            currencies.
          </AppText>
        </View>

        {isLoadingWallets ? (
          <View className="mt-6 gap-4">
            <Skeleton className="h-28 w-full rounded-[24px]" />
            <Skeleton className="h-40 w-full rounded-[24px]" />
            <Skeleton className="h-56 w-full rounded-[24px]" />
          </View>
        ) : walletsError ? (
          <View className="mt-6 gap-4 rounded-[24px] border border-stash-light-border bg-stash-light-surface p-5 dark:border-stash-dark-border dark:bg-stash-dark-surface">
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
              description="Create a wallet before withdrawing money."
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
                      ios: "wallet.pass",
                      android: "account_balance_wallet",
                      web: "account_balance_wallet",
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
                label="Wallet"
                placeholder="Choose a wallet"
                value={selectedWalletId || null}
                options={wallets.map((wallet) => ({
                  value: wallet.id,
                  label: wallet.name,
                }))}
                onChange={handleWalletChange}
              />
            </View>

            {!selectedWalletId ? (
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
                  Choose a wallet to see the available balance for each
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
                  onPress={() => void loadBalances(selectedWalletId)}
                />
              </View>
            ) : withdrawableBalances.length === 0 ? (
              <EmptyState
                title="No available balance"
                description="This wallet has no funds to withdraw. Add money to this wallet first."
                actionLabel="Add money"
                onAction={() => {
                  router.push({
                    pathname: "/(app)/add-money",
                    params: { walletId: selectedWalletId },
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
                        withdrawn.
                      </AppText>
                    </View>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerClassName="gap-3 pr-5"
                  >
                    {withdrawableBalances.map((balance) => {
                      const selected = currency === balance.currency;
                      return (
                        <Pressable
                          key={balance.currency}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Withdraw ${balance.currency}, available ${formatExactAmount(balance.amount_minor)}`}
                          onPress={() => {
                            setCurrency(balance.currency);
                            setAmount("");
                            setErrors({});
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
                        Withdrawal details
                      </AppText>
                      <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                        {currency && availableMinor !== null
                          ? `${formatExactAmount(availableMinor)} ${currency} available`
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
                              ? "Withdraw full balance"
                              : `Withdraw ${percent} percent`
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
                          : "Remaining after withdrawal"}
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
                    placeholder="Add a note for this withdrawal"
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
                  label="Withdraw money"
                  isLoading={isSubmitting}
                  disabled={!canSubmit}
                  symbol={{
                    ios: "arrow.up.right",
                    android: "north_east",
                    web: "north_east",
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
