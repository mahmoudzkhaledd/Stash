import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { AppTextInput } from "@/components/ui/app-text-input";
import { getAuthErrorMessage } from "@/features/auth/auth-error";
import { loginSchema, type LoginValues } from "@/features/auth/validation";
import { supabase } from "@/lib/supabase";
import { useAppPalette } from "@/theme/use-app-palette";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHeaderHeight } from "@react-navigation/elements";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { useRef, useState, type ComponentRef } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";

export default function LoginScreen() {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const colors = useAppPalette();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const headerHeight = useHeaderHeight();
  const scrollToEndOnFocus = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 180);
  };
  const {
    control,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginValues) => {
    setSubmitError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      setSubmitError(getAuthErrorMessage(error));
      return;
    }
  };

  return (
    <LinearGradient
      colors={[colors.gradientStart, colors.gradientEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === "ios" ? headerHeight : 0}
        className="flex-1"
      >
      <ScrollView
        ref={scrollViewRef}
        style={{ flex: 1 }}
        contentContainerClassName="px-5 pb-32 pt-2"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        automaticallyAdjustsScrollIndicatorInsets
        bounces={false}
      >
        <View className="gap-6">
          <View className="gap-3">
            <View className="flex-row items-center gap-2.5">
              <View className="h-10 w-10 items-center justify-center rounded-[14px] bg-stash-light-primary dark:bg-stash-dark-primary">
                <SymbolView
                  name={{ ios: "leaf.fill", android: "eco", web: "eco" }}
                  tintColor={colors.textOnPrimary}
                  size={22}
                  style={{ width: 22, height: 22 }}
                />
              </View>
              <AppText
                variant="headline"
                className="text-xl text-stash-light-text dark:text-stash-dark-text"
              >
                Stash
              </AppText>
            </View>
            <AppText
              variant="headline"
              className="mt-2 text-[32px] leading-10 text-stash-light-text dark:text-stash-dark-text"
            >
              Welcome back
            </AppText>
            <AppText className="text-base text-stash-light-secondary dark:text-stash-dark-secondary">
              Sign in to continue tracking your savings goals.
            </AppText>
          </View>

          <View className="gap-4">
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppTextInput
                  label="Email"
                  value={value}
                  placeholder="you@example.com"
                  onChangeText={onChange}
                  onBlur={onBlur}
                  onFocus={scrollToEndOnFocus}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  error={errors.email?.message}
                  leadingSymbol={{
                    ios: "envelope",
                    android: "mail",
                    web: "mail",
                  }}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppTextInput
                  label="Password"
                  value={value}
                  placeholder="Enter your password"
                  onChangeText={onChange}
                  onBlur={onBlur}
                  onFocus={scrollToEndOnFocus}
                  autoComplete="current-password"
                  secureTextEntry
                  error={errors.password?.message}
                  leadingSymbol={{
                    ios: "lock",
                    android: "lock",
                    web: "lock",
                  }}
                />
              )}
            />
            {submitError ? (
              <View className="flex-row items-center gap-2 rounded-[16px] bg-stash-light-background px-4 py-3 dark:bg-stash-dark-background">
                <SymbolView
                  name={{
                    ios: "exclamationmark.triangle",
                    android: "error",
                    web: "error",
                  }}
                  tintColor={colors.danger}
                  size={18}
                  style={{ width: 18, height: 18 }}
                />
                <AppText
                  variant="caption"
                  className="flex-1 text-xs text-stash-light-danger dark:text-stash-dark-danger"
                >
                  {submitError}
                </AppText>
              </View>
            ) : null}
            <View className="pt-1">
              <AppButton
                label="Sign in"
                isLoading={isSubmitting}
                symbol={{
                  ios: "arrow.right",
                  android: "arrow_forward",
                  web: "arrow_forward",
                }}
                onPress={() => void handleSubmit(onSubmit)()}
              />
            </View>
          </View>

          <View className="flex-row justify-center gap-1">
            <AppText className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
              New to Stash?
            </AppText>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push("/(auth)/register")}
            >
              <AppText
                variant="caption"
                className="text-sm text-stash-light-primary dark:text-stash-dark-primary"
              >
                Create account
              </AppText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
