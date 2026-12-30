import { useCallback, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { AppTextInput } from "@/components/ui/app-text-input";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppPalette } from "@/theme/use-app-palette";
import { validateWalletDraft } from "@/features/wallets/validation";
import {
  getWallet,
  updateWallet,
} from "@/features/wallets/wallet-repository";
import { formatCurrencyAmount } from "@/features/money/money-format";
import { parseMinorAmount } from "@/features/money/money-validation";
import { getWalletIcon, walletIcons } from "@/features/wallets/wallet-icons";
import { useToast } from "@/providers/ToastProvider";
import { getWalletColorTheme, walletColorOptions } from "@/theme/wallet-colors";

const currencies = ["EGP", "USD", "EUR", "GBP", "AED", "SAR"];

function amountMinorToInput(amountMinor: number) {
  const amount = Math.round(amountMinor) / 100;
  return String(Number(amount.toFixed(2)));
}

export default function EditWalletScreen() {
  const params = useLocalSearchParams<{ walletId?: string }>();
  const walletId = typeof params.walletId === "string" ? params.walletId : "";
  const colors = useAppPalette();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("emergency");
  const [walletColor, setWalletColor] = useState<string | null>(null);
  const [displayCurrency, setDisplayCurrency] = useState("EGP");
  const [hasTarget, setHasTarget] = useState(false);
  const [targetAmount, setTargetAmount] = useState("");
  const [targetCurrency, setTargetCurrency] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    name?: string;
    targetAmount?: string;
    targetCurrency?: string;
  }>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const loadWallet = useCallback(async () => {
    if (!walletId) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError("");
    setNotFound(false);
    try {
      const wallet = await getWallet(walletId);
      if (!wallet) {
        setNotFound(true);
        return;
      }
      setName(wallet.name);
      setIcon(wallet.icon);
      setWalletColor(wallet.color);
      setDisplayCurrency(wallet.display_currency ?? "EGP");
      setHasTarget(Boolean(wallet.target_amount && wallet.target_currency));
      setTargetAmount(
        wallet.target_amount !== null
          ? amountMinorToInput(wallet.target_amount)
          : "",
      );
      setTargetCurrency(wallet.target_currency);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load wallet",
      );
    } finally {
      setIsLoading(false);
    }
  }, [walletId]);

  useFocusEffect(
    useCallback(() => {
      void loadWallet();
    }, [loadWallet]),
  );

  const onSubmit = async () => {
    if (!walletId) return;
    setSubmitError("");
    const result = validateWalletDraft({
      name,
      icon,
      targetAmount: hasTarget ? targetAmount : "",
      targetCurrency: hasTarget ? targetCurrency : null,
    });

    if (!result.success) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    try {
      await updateWallet(walletId, {
        name: result.data.name,
        icon,
        color: walletColor,
        displayCurrency,
        targetAmountMinor: result.data.targetAmountMinor,
        targetCurrency: result.data.targetCurrency,
      });
      showToast("Wallet updated", "success");
      router.back();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not update the wallet";
      setSubmitError(message);
      showToast(message, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewIcon = getWalletIcon(icon);
  const previewTheme = getWalletColorTheme(walletColor, {
    background: colors.subtleFill,
    foreground: colors.primary,
  });
  const targetPreviewMinor = hasTarget ? parseMinorAmount(targetAmount) : null;

  if (isLoading) {
    return (
      <View className="flex-1 bg-stash-light-surface px-5 pt-4 dark:bg-stash-dark-surface">
        <View className="gap-5">
          <View className="flex-row items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-[14px]" />
            <View className="flex-1 gap-2">
              <Skeleton className="h-4 w-32 rounded-full" />
              <Skeleton className="h-3 w-48 rounded-full" />
            </View>
          </View>
          <View className="flex-row items-center gap-4">
            <Skeleton className="h-14 w-14 rounded-[18px]" />
            <View className="flex-1 gap-2">
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-5 w-40 rounded-full" />
            </View>
          </View>
          <Skeleton className="h-14 w-full rounded-[16px]" />
          <Skeleton className="h-28 w-full rounded-[16px]" />
          <Skeleton className="h-px w-full" />
          <Skeleton className="h-12 w-2/3 rounded-full" />
        </View>
      </View>
    );
  }

  if (notFound) {
    return (
      <View className="flex-1 bg-stash-light-surface px-5 pt-6 dark:bg-stash-dark-surface">
        <EmptyState
          variant="not-found"
          title="Wallet not found"
          description="This wallet may have been archived or is no longer available."
          actionLabel="Back to home"
          onAction={() => router.replace("/(app)")}
        />
      </View>
    );
  }

  if (loadError) {
    return (
      <View className="flex-1 items-center gap-4 bg-stash-light-surface px-5 pt-10 dark:bg-stash-dark-surface">
        <AppText
          variant="title"
          className="text-lg text-stash-light-text dark:text-stash-dark-text"
        >
          Could not load wallet
        </AppText>
        <AppText className="text-center text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
          {loadError}
        </AppText>
        <View className="w-full">
          <AppButton
            label="Try again"
            variant="outlined"
            onPress={() => void loadWallet()}
          />
        </View>
      </View>
    );
  }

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
        <View className="gap-6">
          <View className="gap-5">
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
                  Wallet identity
                </AppText>
                <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  Name, icon, and color.
                </AppText>
              </View>
            </View>

            <View className="flex-row items-center gap-4">
              <View
                className="h-14 w-14 items-center justify-center rounded-[18px]"
                style={{ backgroundColor: previewTheme.background }}
              >
                <SymbolView
                  name={previewIcon}
                  tintColor={previewTheme.foreground}
                  size={26}
                  style={{ width: 26, height: 26 }}
                />
              </View>
              <View className="min-w-0 flex-1">
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                >
                  Preview
                </AppText>
                <AppText
                  variant="title"
                  className="mt-1 text-lg text-stash-light-text dark:text-stash-dark-text"
                  numberOfLines={1}
                >
                  {name.trim() || "Your wallet"}
                </AppText>
              </View>
            </View>

            <AppTextInput
              label="Wallet name"
              placeholder="Emergency fund"
              value={name}
              onChangeText={(value) => {
                setName(value);
                if (errors.name) {
                  setErrors((current) => ({ ...current, name: undefined }));
                }
              }}
              maxLength={100}
              autoCapitalize="sentences"
              error={errors.name}
              leadingSymbol={{
                ios: "textformat",
                android: "text_fields",
                web: "text_fields",
              }}
            />

            <View className="gap-3">
              <AppText
                variant="caption"
                className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
              >
                Icon
              </AppText>
              <View className="flex-row flex-wrap gap-2">
                {walletIcons.map((item) => {
                  const selected = icon === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose ${item.id} icon`}
                      accessibilityState={{ selected }}
                      onPress={() => setIcon(item.id)}
                      className={`h-14 items-center justify-center rounded-[16px] border ${
                        selected
                          ? "border-stash-light-primary bg-stash-light-subtle dark:border-stash-dark-primary dark:bg-stash-dark-subtle"
                          : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
                      }`}
                      style={{ width: "22.5%" }}
                    >
                      <SymbolView
                        name={{
                          ios: item.ios,
                          android: item.android,
                          web: item.web,
                        }}
                        tintColor={
                          selected ? colors.primary : colors.secondaryText
                        }
                        size={22}
                        style={{ width: 22, height: 22 }}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="gap-3">
              <View className="flex-row items-center justify-between">
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                >
                  Wallet color
                </AppText>
                <AppText className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary">
                  Optional
                </AppText>
              </View>
              <View className="flex-row flex-wrap gap-3">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="No wallet color"
                  accessibilityState={{ selected: walletColor === null }}
                  onPress={() => setWalletColor(null)}
                  className={`h-12 w-12 items-center justify-center rounded-full border-2 ${
                    walletColor === null
                      ? "border-stash-light-primary dark:border-stash-dark-primary"
                      : "border-transparent"
                  }`}
                >
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                    <SymbolView
                      name={{ ios: "xmark", android: "close", web: "close" }}
                      tintColor={colors.secondaryText}
                      size={16}
                      style={{ width: 16, height: 16 }}
                    />
                  </View>
                </Pressable>
                {walletColorOptions.map((option) => {
                  const selected = walletColor === option.color;
                  return (
                    <Pressable
                      key={option.color}
                      accessibilityRole="button"
                      accessibilityLabel={`Use wallet color ${option.color}`}
                      accessibilityState={{ selected }}
                      onPress={() => setWalletColor(option.color)}
                      className={`h-12 w-12 items-center justify-center rounded-full border-2 ${
                        selected
                          ? "border-stash-light-primary dark:border-stash-dark-primary"
                          : "border-transparent"
                      }`}
                    >
                      <View
                        className="h-9 w-9 items-center justify-center rounded-full"
                        style={{ backgroundColor: option.color }}
                      >
                        {selected ? (
                          <SymbolView
                            name={{
                              ios: "checkmark",
                              android: "check",
                              web: "check",
                            }}
                            tintColor={option.foreground}
                            size={16}
                            style={{ width: 16, height: 16 }}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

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
                  Display currency
                </AppText>
                <AppText className="mt-0.5 text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
                  Used for the wallet&apos;s unified total.
                </AppText>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2 pr-5"
            >
              {currencies.map((currency) => {
                const selected = displayCurrency === currency;
                return (
                  <Pressable
                    key={currency}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setDisplayCurrency(currency)}
                    className={`h-11 flex-row items-center justify-center gap-1.5 rounded-full border px-4 ${
                      selected
                        ? "border-stash-light-primary bg-stash-light-primary dark:border-stash-dark-primary dark:bg-stash-dark-primary"
                        : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
                    }`}
                  >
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
                    <AppText
                      variant="title"
                      className={`text-sm ${
                        selected
                          ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                          : "text-stash-light-text dark:text-stash-dark-text"
                      }`}
                    >
                      {currency}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View className="h-px bg-stash-light-border dark:bg-stash-dark-border" />

          <View className="gap-4">
            <View className="flex-row items-center gap-3">
              <View
                className={`h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${
                  hasTarget
                    ? "bg-stash-light-accent dark:bg-stash-dark-accent"
                    : "bg-stash-light-subtle dark:bg-stash-dark-subtle"
                }`}
              >
                <SymbolView
                  name={{
                    ios: "target",
                    android: "track_changes",
                    web: "track_changes",
                  }}
                  tintColor={hasTarget ? colors.accentText : colors.primary}
                  size={22}
                  style={{ width: 22, height: 22 }}
                />
              </View>
              <View className="min-w-0 flex-1">
                <AppText
                  variant="title"
                  className="text-base text-stash-light-text dark:text-stash-dark-text"
                >
                  Savings target
                </AppText>
                <AppText className="mt-0.5 text-sm leading-5 text-stash-light-secondary dark:text-stash-dark-secondary">
                  Track progress toward a goal amount.
                </AppText>
              </View>
              <Switch
                value={hasTarget}
                onValueChange={(value) => {
                  setHasTarget(value);
                  if (!value) {
                    setTargetAmount("");
                    setTargetCurrency(null);
                    setErrors((current) => ({
                      ...current,
                      targetAmount: undefined,
                      targetCurrency: undefined,
                    }));
                  }
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.textOnPrimary}
              />
            </View>

            {hasTarget ? (
              <View className="gap-4 border-t border-stash-light-border pt-4 dark:border-stash-dark-border">
                <AppTextInput
                  label="Target amount"
                  placeholder="10000"
                  value={targetAmount}
                  onChangeText={(value) => {
                    setTargetAmount(value);
                    if (errors.targetAmount) {
                      setErrors((current) => ({
                        ...current,
                        targetAmount: undefined,
                      }));
                    }
                  }}
                  keyboardType="decimal-pad"
                  error={errors.targetAmount}
                  leadingSymbol={{
                    ios: "dollarsign.circle",
                    android: "savings",
                    web: "savings",
                  }}
                />

                <View className="gap-2.5">
                  <AppText
                    variant="caption"
                    className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                  >
                    Target currency
                  </AppText>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerClassName="gap-2 pr-5"
                  >
                    {currencies.map((currency) => {
                      const selected = targetCurrency === currency;
                      return (
                        <Pressable
                          key={currency}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setTargetCurrency(currency);
                            if (errors.targetCurrency) {
                              setErrors((current) => ({
                                ...current,
                                targetCurrency: undefined,
                              }));
                            }
                          }}
                          className={`h-11 flex-row items-center justify-center gap-1.5 rounded-full border px-4 ${
                            selected
                              ? "border-stash-light-primary bg-stash-light-primary dark:border-stash-dark-primary dark:bg-stash-dark-primary"
                              : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
                          }`}
                        >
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
                          <AppText
                            variant="title"
                            className={`text-sm ${
                              selected
                                ? "text-stash-light-primaryText dark:text-stash-dark-primaryText"
                                : "text-stash-light-text dark:text-stash-dark-text"
                            }`}
                          >
                            {currency}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  {errors.targetCurrency ? (
                    <AppText
                      variant="caption"
                      className="text-xs text-stash-light-danger dark:text-stash-dark-danger"
                    >
                      {errors.targetCurrency}
                    </AppText>
                  ) : null}
                </View>

                {targetPreviewMinor && targetCurrency ? (
                  <View className="flex-row items-center gap-3 rounded-[16px] bg-stash-light-subtle px-4 py-3 dark:bg-stash-dark-subtle">
                    <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stash-light-accent dark:bg-stash-dark-accent">
                      <SymbolView
                        name={{
                          ios: "flag.checkered",
                          android: "flag",
                          web: "flag",
                        }}
                        tintColor={colors.accentText}
                        size={18}
                        style={{ width: 18, height: 18 }}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <AppText
                        variant="caption"
                        className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                      >
                        Goal preview
                      </AppText>
                      <AppText
                        variant="title"
                        className="mt-0.5 text-sm text-stash-light-text dark:text-stash-dark-text"
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.6}
                      >
                        {formatCurrencyAmount(targetPreviewMinor, targetCurrency)}
                      </AppText>
                    </View>
                    <AppText
                      variant="caption"
                      className="shrink-0 text-xs text-stash-light-primary dark:text-stash-dark-primary"
                    >
                      {targetCurrency}
                    </AppText>
                  </View>
                ) : null}
              </View>
            ) : (
              <View className="flex-row items-center gap-2.5 rounded-[16px] bg-stash-light-subtle px-3.5 py-3 dark:bg-stash-dark-subtle">
                <SymbolView
                  name={{
                    ios: "info.circle",
                    android: "info",
                    web: "info",
                  }}
                  tintColor={colors.secondaryText}
                  size={18}
                  style={{ width: 18, height: 18 }}
                />
                <AppText className="min-w-0 flex-1 text-xs leading-4 text-stash-light-secondary dark:text-stash-dark-secondary">
                  No goal set — you can switch this on anytime to track
                  progress.
                </AppText>
              </View>
            )}
          </View>

          {submitError ? (
            <AppText
              variant="caption"
              className="text-center text-xs text-stash-light-danger dark:text-stash-dark-danger"
            >
              {submitError}
            </AppText>
          ) : null}

          <AppButton
            label="Save changes"
            isLoading={isSubmitting}
            symbol={{ ios: "checkmark", android: "check", web: "check" }}
            onPress={() => void onSubmit()}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
