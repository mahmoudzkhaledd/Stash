import { Stack } from "expo-router";
import { useColorScheme } from "nativewind";
import { palette } from "@/theme/tokens";

export default function AuthLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTitle: "",
        headerShadowVisible: false,
        headerBackVisible: true,
        headerBackTitle: "Back",
        headerStyle: {
          backgroundColor: isDark
            ? palette.dark.gradientStart
            : palette.light.gradientStart,
        },
        headerTintColor: isDark ? palette.dark.text : palette.light.text,
        contentStyle: {
          backgroundColor: isDark
            ? palette.dark.background
            : palette.light.background,
        },
      }}
    >
      <Stack.Screen
        name="onboarding"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="verify-email" />
    </Stack>
  );
}
