import { Stack, useSegments, router } from "expo-router";
import { useFonts } from "expo-font";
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
import { fontAssets } from "@/theme/fonts";
import "../global.css";
import { useEffect, type PropsWithChildren } from "react";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  return (
    <SafeAreaProvider>
      <SupabaseProvider>
        <ToastProvider>
          <SplashScreenController
            isAppReady={fontsLoaded || Boolean(fontError)}
          />
          <AuthGuard>
            <Stack screenOptions={{ headerShown: false }} />
          </AuthGuard>
        </ToastProvider>
      </SupabaseProvider>
    </SafeAreaProvider>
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
