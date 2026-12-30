import { Stack } from "expo-router";
import { useAppPalette } from "@/theme/use-app-palette";

export default function AppLayout() {
  const colors = useAppPalette();
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
      <Stack.Screen
        name="create-wallet"
        options={{
          title: "Add wallet",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="edit-wallet"
        options={{
          title: "Edit wallet",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="add-money"
        options={{
          title: "Add money",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="withdraw-money"
        options={{
          title: "Withdraw money",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="transfer-money"
        options={{
          title: "Transfer money",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="analytics"
        options={{
          title: "Savings analytics",
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="history"
        options={{
          title: "Transaction history",
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="archived-wallets"
        options={{
          title: "Archived wallets",
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
      <Stack.Screen
        name="exchange-rates"
        options={{
          title: "Exchange rates",
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.gradientStart },
          contentStyle: { backgroundColor: colors.gradientStart },
        }}
      />
      <Stack.Screen
        name="wallet/[walletId]"
        options={{
          title: "Wallet",
          headerBackTitle: "Back",
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.surface },
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
    </Stack>
  );
}
