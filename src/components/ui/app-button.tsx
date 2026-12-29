import {
  Pressable,
  type PressableProps,
  ActivityIndicator,
  View,
} from "react-native";
import {
  SymbolView,
  type SFSymbol,
  type AndroidSymbol,
} from "expo-symbols";
import { AppText } from "./app-text";
import { useAppPalette } from "@/theme/use-app-palette";

type ButtonVariant = "filled" | "outlined" | "soft" | "accent" | "ghost";

type AppButtonProps = PressableProps & {
  label: string;
  isLoading?: boolean;
  variant?: ButtonVariant;
  symbol?: {
    ios: SFSymbol;
    android: AndroidSymbol;
    web: AndroidSymbol;
  };
};

const containerClasses: Record<ButtonVariant, string> = {
  filled:
    "border-transparent bg-stash-light-primary dark:bg-stash-dark-primary",
  outlined:
    "border-stash-light-border bg-stash-light-surface dark:border-stash-dark-border dark:bg-stash-dark-surface",
  soft: "border-transparent bg-stash-light-subtle dark:bg-stash-dark-subtle",
  accent:
    "border-transparent bg-stash-light-accent dark:bg-stash-dark-accent",
  ghost: "border-transparent bg-transparent",
};

const labelClasses: Record<ButtonVariant, string> = {
  filled:
    "text-stash-light-primaryText dark:text-stash-dark-primaryText",
  outlined: "text-stash-light-text dark:text-stash-dark-text",
  soft: "text-stash-light-text dark:text-stash-dark-text",
  accent: "text-stash-light-accentText dark:text-stash-dark-accentText",
  ghost: "text-stash-light-primary dark:text-stash-dark-primary",
};

export function AppButton({
  label,
  isLoading = false,
  variant = "filled",
  symbol,
  disabled,
  ...props
}: AppButtonProps) {
  const isDisabled = disabled || isLoading;
  const colors = useAppPalette();
  const tintColor =
    variant === "filled"
      ? colors.textOnPrimary
      : variant === "accent"
        ? colors.accentText
        : variant === "ghost"
          ? colors.primary
          : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      disabled={isDisabled}
      className={`h-14 flex-row items-center justify-center rounded-full border px-5 ${containerClasses[variant]}`}
      style={({ pressed }) => ({
        opacity: isDisabled ? 0.5 : pressed ? 0.82 : 1,
      })}
      {...props}
    >
      {isLoading ? (
        <ActivityIndicator color={tintColor} />
      ) : (
        <View className="flex-row items-center justify-center gap-2">
          {symbol ? (
            <SymbolView
              name={symbol}
              tintColor={tintColor}
              size={20}
              style={{ width: 20, height: 20 }}
            />
          ) : null}
          <AppText
            variant="title"
            className={`text-base ${labelClasses[variant]}`}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}
