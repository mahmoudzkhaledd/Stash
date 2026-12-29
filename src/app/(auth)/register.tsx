import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { AppTextInput } from "@/components/ui/app-text-input";
import { getAuthErrorMessage } from "@/features/auth/auth-error";
import {
  registerSchema,
  type RegisterValues,
} from "@/features/auth/validation";
import { supabase } from "@/lib/supabase";
import { useAppPalette } from "@/theme/use-app-palette";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHeaderHeight } from "@react-navigation/elements";
import { router } from "expo-router";
import * as Linking from "expo-linking";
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

const fields = [
  {
    name: "name",
    label: "Name",
    placeholder: "Your name",
    autoComplete: "name",
    ios: "person",
    android: "person",
    keyboardType: "default",
    secureTextEntry: false,
    autoCapitalize: "words",
  },
  {
    name: "email",
    label: "Email",
    placeholder: "you@example.com",
    autoComplete: "email",
    ios: "envelope",
    android: "mail",
    keyboardType: "email-address",
    secureTextEntry: false,
    autoCapitalize: "none",
  },
  {
    name: "password",
    label: "Password",
    placeholder: "Create a password",
    autoComplete: "new-password",
    ios: "lock",
    android: "lock",
    keyboardType: "default",
    secureTextEntry: true,
    autoCapitalize: "none",
  },
  {
    name: "confirmPassword",
    label: "Confirm password",
    placeholder: "Re-enter your password",
    autoComplete: "new-password",
    ios: "lock",
    android: "lock",
    keyboardType: "default",
    secureTextEntry: true,
    autoCapitalize: "none",
  },
] as const;

export default function RegisterScreen() {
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
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    setSubmitError(null);
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { display_name: values.name },
        emailRedirectTo:
          Platform.OS === "web"
            ? Linking.createURL("/")
            : "stash://verify-email",
      },
    });

    if (error) {
      setSubmitError(getAuthErrorMessage(error));
      return;
    }

    if (!data.session) {
      router.replace({
        pathname: "/(auth)/verify-email",
        params: { email: values.email },
      });
      return;
    }

    router.replace({
      pathname: "/(auth)/verify-email",
      params: { email: values.email },
    });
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
              Create account
            </AppText>
            <AppText className="text-base text-stash-light-secondary dark:text-stash-dark-secondary">
              Start organising your savings goals in minutes.
            </AppText>
          </View>

          <View className="gap-4">
            {fields.map((field) => (
              <Controller
                key={field.name}
                control={control}
                name={field.name}
                render={({ field: { onChange, onBlur, value } }) => (
                  <AppTextInput
                    label={field.label}
                    value={String(value ?? "")}
                    placeholder={field.placeholder}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    onFocus={scrollToEndOnFocus}
                    autoCapitalize={field.autoCapitalize}
                    autoComplete={field.autoComplete}
                    keyboardType={field.keyboardType}
                    secureTextEntry={field.secureTextEntry}
                    leadingSymbol={{
                      ios: field.ios,
                      android: field.android,
                      web: field.android,
                    }}
                    error={errors[field.name]?.message}
                  />
                )}
              />
            ))}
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
                label="Create account"
                isLoading={isSubmitting}
                symbol={{
                  ios: "person.badge.plus",
                  android: "person_add",
                  web: "person_add",
                }}
                onPress={() => void handleSubmit(onSubmit)()}
              />
            </View>
          </View>

          <View className="flex-row justify-center gap-1">
            <AppText className="text-sm text-stash-light-secondary dark:text-stash-dark-secondary">
              Already have an account?
            </AppText>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.replace("/(auth)/login")}
            >
              <AppText
                variant="caption"
                className="text-sm text-stash-light-primary dark:text-stash-dark-primary"
              >
                Sign in
              </AppText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
