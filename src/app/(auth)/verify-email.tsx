import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";
import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { supabase } from "@/lib/supabase";
import { useAppPalette } from "@/theme/use-app-palette";
import { Skeleton } from "@/components/ui/skeleton";

export default function VerifyEmailScreen() {
  const colors = useAppPalette();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = params.email || "";
  const [isChecking, setIsChecking] = useState(false);
  const [message, setMessage] = useState("");

  const checkVerification = async () => {
    setIsChecking(true);
    setMessage("");

    const { data, error } = await supabase.auth.getUser();
    if (!error) {
      await supabase.auth.refreshSession();
    }
    setIsChecking(false);

    if (error) {
      setMessage("Could not refresh verification status.");
      return;
    }

    if (data.user?.email_confirmed_at) {
      router.replace("/(app)");
      return;
    }

    setMessage("Your email is still unverified.");
  };

  const resendVerification = async () => {
    if (!email) {
      setMessage("Your email address is unavailable.");
      return;
    }

    setIsChecking(true);
    setMessage("");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
    });
    setIsChecking(false);

    setMessage(
      error
        ? "Could not resend the verification email."
        : "Verification email sent.",
    );
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace("/(auth)/onboarding");
  };

  return (
    <LinearGradient
      colors={[colors.gradientStart, colors.gradientEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView edges={["bottom"]} className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerClassName="flex-grow px-5 pb-10 pt-2"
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
                Verify your email
              </AppText>
              <AppText className="text-base leading-6 text-stash-light-secondary dark:text-stash-dark-secondary">
                Open the verification link we sent you to activate your
                account.
              </AppText>
            </View>

            <View className="flex-row items-start gap-4">
              <View className="h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-stash-light-accent dark:bg-stash-dark-accent">
                <SymbolView
                  name={{
                    ios: "envelope.badge",
                    android: "mark_email_unread",
                    web: "mark_email_unread",
                  }}
                  tintColor={colors.accentText}
                  size={26}
                  style={{ width: 26, height: 26 }}
                />
              </View>
              <View className="min-w-0 flex-1">
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                >
                  Verification link sent to
                </AppText>
                <AppText
                  variant="title"
                  className="mt-1 text-base text-stash-light-text dark:text-stash-dark-text"
                >
                  {email || "your email address"}
                </AppText>
                <AppText className="mt-1 text-sm leading-5 text-stash-light-secondary dark:text-stash-dark-secondary">
                  Didn&apos;t receive it? Check your spam folder or resend the
                  email below.
                </AppText>
              </View>
            </View>

            {message ? (
              <View className="flex-row items-center gap-2 rounded-[16px] border border-stash-light-border bg-stash-light-surface/60 px-4 py-3 dark:border-stash-dark-border dark:bg-stash-dark-surface/60">
                <SymbolView
                  name={{
                    ios: "info.circle",
                    android: "info",
                    web: "info",
                  }}
                  tintColor={colors.primary}
                  size={18}
                  style={{ width: 18, height: 18 }}
                />
                <AppText
                  variant="caption"
                  className="min-w-0 flex-1 text-sm text-stash-light-text dark:text-stash-dark-text"
                >
                  {message}
                </AppText>
              </View>
            ) : null}

            {isChecking ? (
              <View className="gap-3">
                <Skeleton className="h-14 w-full rounded-full" />
                <Skeleton className="h-14 w-full rounded-full" />
                <Skeleton className="h-14 w-full rounded-full" />
              </View>
            ) : (
              <View className="gap-3">
                <AppButton
                  label="I've verified my email"
                  symbol={{
                    ios: "checkmark.circle",
                    android: "check_circle",
                    web: "check_circle",
                  }}
                  onPress={() => void checkVerification()}
                />
                <AppButton
                  label="Resend email"
                  variant="outlined"
                  symbol={{
                    ios: "arrow.clockwise",
                    android: "refresh",
                    web: "refresh",
                  }}
                  onPress={() => void resendVerification()}
                />
                <AppButton
                  label="Sign out"
                  variant="ghost"
                  onPress={() => void signOut()}
                />
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}
