import { Stack } from "expo-router";
import { useAppPalette } from "@/theme/use-app-palette";

export default function AppLayout() {
  const colors = useAppPalette();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen
        name="create-wallet"
        options={{
          title: "Add wallet",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.background },
        }}
      />
      <Stack.Screen
        name="add-money"
        options={{
          title: "Add money",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="withdraw-money"
        options={{
          title: "Withdraw money",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="wallet/[walletId]"
        options={{
          title: "Wallet",
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.background },
        }}
      />
    </Stack>
  );
}
