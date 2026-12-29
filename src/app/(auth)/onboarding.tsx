import { AppButton } from "@/components/ui/app-button";
import { AppText } from "@/components/ui/app-text";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppPalette } from "@/theme/use-app-palette";

const highlights = [
  {
    title: "Multi-currency wallets",
    description: "Keep every currency balance in one organised place.",
    symbol: {
      ios: "globe",
      android: "public",
      web: "public",
    },
  },
  {
    title: "Goal progress",
    description: "See how close you are to each savings target.",
    symbol: {
      ios: "target",
      android: "track_changes",
      web: "track_changes",
    },
  },
  {
    title: "Simple money flow",
    description: "Add and withdraw funds without hidden surprises.",
    symbol: {
      ios: "arrow.left.arrow.right",
      android: "swap_horiz",
      web: "swap_horiz",
    },
  },
] as const;

export default function OnboardingScreen() {
  const colors = useAppPalette();
  return (
    <LinearGradient
      colors={[colors.gradientStart, colors.gradientEnd]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={{ flex: 1 }}
    >
      <SafeAreaView className="flex-1">
        <View className="flex-1 justify-between px-5 pb-6 pt-8">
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

        <View className="my-6">
          <View className="relative h-[300px] items-center justify-center">
            <View className="absolute h-[220px] w-[220px] rotate-[-8deg] rounded-[36px] border border-stash-light-border bg-stash-light-subtle dark:border-stash-dark-border dark:bg-stash-dark-subtle" />
            <View className="absolute h-[220px] w-[220px] rotate-[6deg] rounded-[36px] bg-stash-light-accent/70 dark:bg-stash-dark-accent/70" />
            <View className="h-[220px] w-[220px] items-center justify-center rounded-[36px] bg-stash-light-primary p-5 dark:bg-stash-dark-primary">
              <View className="w-full flex-row items-center justify-between">
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-primaryText/80 dark:text-stash-dark-primaryText/80"
                >
                  Total saved
                </AppText>
                <SymbolView
                  name={{
                    ios: "chart.line.uptrend.xyaxis",
                    android: "trending_up",
                    web: "trending_up",
                  }}
                  tintColor={colors.textOnPrimary}
                  size={18}
                  style={{ width: 18, height: 18 }}
                />
              </View>
              <AppText
                variant="headline"
                className="mt-3 text-[34px] leading-[40px] text-stash-light-primaryText dark:text-stash-dark-primaryText"
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                12,480.50
              </AppText>
              <View className="mt-2 flex-row items-center gap-1.5">
                <View className="h-1.5 w-1.5 rounded-full bg-stash-light-accent dark:bg-stash-dark-accent" />
                <AppText
                  variant="caption"
                  className="text-xs text-stash-light-primaryText/80 dark:text-stash-dark-primaryText/80"
                >
                  EGP · Emergency fund
                </AppText>
              </View>
              <View className="mt-6 w-full flex-row gap-2">
                <View className="h-2 flex-1 rounded-full bg-stash-light-primaryText/20 dark:bg-stash-dark-primaryText/20">
                  <View className="h-full w-3/4 rounded-full bg-stash-light-accent dark:bg-stash-dark-accent" />
                </View>
              </View>
            </View>
          </View>
        </View>

        <View className="gap-6">
          <View className="gap-2">
            <AppText
              variant="headline"
              className="text-[32px] leading-10 text-stash-light-text dark:text-stash-dark-text"
            >
              Save with intention.
            </AppText>
            <AppText className="text-base leading-6 text-stash-light-secondary dark:text-stash-dark-secondary">
              Organise every savings goal and follow your progress across
              currencies.
            </AppText>
          </View>

          <View className="gap-3">
            {highlights.map((item) => (
              <View key={item.title} className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
                  <SymbolView
                    name={item.symbol}
                    tintColor={colors.primary}
                    size={18}
                    style={{ width: 18, height: 18 }}
                  />
                </View>
                <View className="flex-1">
                  <AppText
                    variant="title"
                    className="text-sm text-stash-light-text dark:text-stash-dark-text"
                  >
                    {item.title}
                  </AppText>
                  <AppText className="mt-0.5 text-xs text-stash-light-secondary dark:text-stash-dark-secondary">
                    {item.description}
                  </AppText>
                </View>
              </View>
            ))}
          </View>

          <View className="gap-3 pt-1">
            <AppButton
              label="Create a new account"
              symbol={{
                ios: "person.badge.plus",
                android: "person_add",
                web: "person_add",
              }}
              onPress={() => router.push("/(auth)/register")}
            />
            <AppButton
              label="Sign in"
              variant="outlined"
              symbol={{
                ios: "arrow.right",
                android: "arrow_forward",
                web: "arrow_forward",
              }}
              onPress={() => router.push("/(auth)/login")}
            />
          </View>
        </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
