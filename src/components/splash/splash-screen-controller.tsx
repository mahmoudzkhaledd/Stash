import { useEffect } from "react";
import * as SplashScreen from "expo-splash-screen";
import { useSupabase } from "@/providers/SupabaseProvider";

type SplashScreenControllerProps = {
  isAppReady: boolean;
};

export function SplashScreenController({
  isAppReady,
}: SplashScreenControllerProps) {
  const { isLoading: isAuthLoading } = useSupabase();

  useEffect(() => {
    if (isAppReady && !isAuthLoading) {
      void SplashScreen.hideAsync();
    }
  }, [isAppReady, isAuthLoading]);

  return null;
}
