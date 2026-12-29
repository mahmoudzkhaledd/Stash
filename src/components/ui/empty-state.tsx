import { View } from "react-native";
import {
  SymbolView,
  type AndroidSymbol,
  type SFSymbol,
} from "expo-symbols";
import { AppText } from "./app-text";
import { AppButton } from "./app-button";
import { useAppPalette } from "@/theme/use-app-palette";

type EmptyStateProps = {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  variant?: "empty" | "not-found";
};

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  variant = "empty",
}: EmptyStateProps) {
  const colors = useAppPalette();
  const symbol: {
    ios: SFSymbol;
    android: AndroidSymbol;
    web: AndroidSymbol;
  } =
    variant === "not-found"
      ? {
          ios: "magnifyingglass",
          android: "search_off",
          web: "search_off",
        }
      : {
          ios: "rectangle.stack",
          android: "inventory_2",
          web: "inventory_2",
        };

  return (
    <View className="items-center rounded-[24px] border border-stash-light-border bg-stash-light-surface px-6 py-9 dark:border-stash-dark-border dark:bg-stash-dark-surface">
      <View className="h-16 w-16 items-center justify-center rounded-[22px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
        <SymbolView
          name={symbol}
          tintColor={colors.primary}
          size={28}
          style={{ width: 28, height: 28 }}
        />
      </View>
      <AppText
        variant="title"
        className="mt-4 text-center text-lg text-stash-light-text dark:text-stash-dark-text"
      >
        {title}
      </AppText>
      <AppText className="mt-2 max-w-[280px] text-center text-sm leading-5 text-stash-light-secondary dark:text-stash-dark-secondary">
        {description}
      </AppText>
      {actionLabel && onAction ? (
        <View className="mt-6 w-full">
          <AppButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
