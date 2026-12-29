import { useState } from "react";
import {
  Pressable,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import {
  SymbolView,
  type SFSymbol,
  type AndroidSymbol,
} from "expo-symbols";
import { AppText } from "./app-text";
import { useAppPalette } from "@/theme/use-app-palette";

type AppTextInputProps = TextInputProps & {
  label: string;
  error?: string;
  leadingSymbol?: {
    ios: SFSymbol;
    android: AndroidSymbol;
    web: AndroidSymbol;
  };
  trailingSymbol?: {
    ios: SFSymbol;
    android: AndroidSymbol;
    web: AndroidSymbol;
  };
  onPressTrailingSymbol?: () => void;
};

export function AppTextInput({
  label,
  error,
  style,
  leadingSymbol,
  trailingSymbol,
  onPressTrailingSymbol,
  onFocus,
  onBlur,
  ...props
}: AppTextInputProps) {
  const colors = useAppPalette();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View className="gap-2">
      <AppText
        variant="caption"
        className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
      >
        {label}
      </AppText>
      <View
        className={`min-h-14 flex-row items-center rounded-[16px] border px-4 ${
          isFocused
            ? "border-stash-light-primary bg-stash-light-surface dark:border-stash-dark-primary dark:bg-stash-dark-surface"
            : "border-stash-light-border bg-stash-light-background dark:border-stash-dark-border dark:bg-stash-dark-background"
        }`}
      >
        {leadingSymbol ? (
          <SymbolView
            name={leadingSymbol}
            tintColor={isFocused ? colors.primary : colors.secondaryText}
            size={20}
            style={{ width: 20, height: 20, marginRight: 12 }}
          />
        ) : null}
        <TextInput
          placeholderTextColor={colors.secondaryText}
          selectionColor={colors.primary}
          className="flex-1 py-3 text-base text-stash-light-text dark:text-stash-dark-text"
          style={[{ fontFamily: "Inter" }, style]}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          {...props}
        />
        {trailingSymbol ? (
          <Pressable
            accessibilityRole="button"
            onPress={onPressTrailingSymbol}
            className="ml-2 h-10 w-10 items-center justify-center rounded-full"
          >
            <SymbolView
              name={trailingSymbol}
              tintColor={colors.secondaryText}
              size={20}
              style={{ width: 20, height: 20 }}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText
          variant="caption"
          className="text-xs text-stash-light-danger dark:text-stash-dark-danger"
        >
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
