import {
  Stack,
  useSegments,
  router,
  ThemeProvider,
  DarkTheme,
  DefaultTheme,
} from "expo-router";
import { useFonts } from "expo-font";
import { useColorScheme } from "nativewind";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  SupabaseProvider,
  useSupabase,
} from "@/providers/SupabaseProvider";
import { SplashScreenController } from "@/components/splash/splash-screen-controller";
import { isEmailVerified } from "@/features/auth/auth-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ToastProvider } from "@/providers/ToastProvider";
import { ExchangeRateProvider } from "@/providers/ExchangeRateProvider";
import { fontAssets } from "@/theme/fonts";
import { useAppPalette } from "@/theme/use-app-palette";
import "../global.css";
import { useEffect, type PropsWithChildren } from "react";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const colors = useAppPalette();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const baseNavigationTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavigationTheme,
    dark: isDark,
    colors: {
      ...baseNavigationTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <SafeAreaProvider>
        <SupabaseProvider>
          <ExchangeRateProvider>
            <ToastProvider>
              <SplashScreenController
                isAppReady={fontsLoaded || Boolean(fontError)}
              />
              <AuthGuard>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                  }}
                />
              </AuthGuard>
            </ToastProvider>
          </ExchangeRateProvider>
        </SupabaseProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

function AuthGuard({ children }: PropsWithChildren) {
  const { session, isLoading } = useSupabase();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;

    const currentPath = segments.join("/");
    const inAuthGroup = segments[0] === "(auth)";

    if (!session) {
      if (
        inAuthGroup &&
        [
          "/(auth)/onboarding",
          "/(auth)/login",
          "/(auth)/register",
          "/(auth)/verify-email",
        ].includes(
          `/${currentPath}`,
        )
      ) {
        return;
      }
      router.replace("/(auth)/onboarding");
      return;
    }

    if (!isEmailVerified(session)) {
      if (currentPath === "(auth)/verify-email") return;
      router.replace("/(auth)/verify-email");
      return;
    }

    if (segments[0] === "(app)") return;
    router.replace("/(app)");
  }, [isLoading, session, segments]);

  if (isLoading) return <PageSkeleton />;
  return children;
}
