import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export const walletIcons = [
  {
    id: "emergency",
    ios: "cross.case",
    android: "medical_services",
    web: "medical_services",
  },
  {
    id: "car",
    ios: "car",
    android: "directions_car",
    web: "directions_car",
  },
  {
    id: "phone",
    ios: "iphone",
    android: "smartphone",
    web: "smartphone",
  },
  {
    id: "laptop",
    ios: "laptopcomputer",
    android: "laptop",
    web: "laptop",
  },
  {
    id: "home",
    ios: "house",
    android: "home",
    web: "home",
  },
  {
    id: "travel",
    ios: "airplane",
    android: "flight",
    web: "flight",
  },
  {
    id: "education",
    ios: "graduationcap",
    android: "school",
    web: "school",
  },
  {
    id: "health",
    ios: "heart",
    android: "favorite",
    web: "favorite",
  },
  {
    id: "shopping",
    ios: "bag",
    android: "shopping_bag",
    web: "shopping_bag",
  },
  {
    id: "gift",
    ios: "gift",
    android: "card_giftcard",
    web: "card_giftcard",
  },
  {
    id: "business",
    ios: "briefcase",
    android: "work",
    web: "work",
  },
  {
    id: "gaming",
    ios: "gamecontroller",
    android: "sports_esports",
    web: "sports_esports",
  },
] as const satisfies readonly {
  id: string;
  ios: SFSymbol;
  android: AndroidSymbol;
  web: AndroidSymbol;
}[];

export type WalletIconSymbol = {
  ios: SFSymbol;
  android: AndroidSymbol;
  web: AndroidSymbol;
};

export function getWalletIcon(iconId: string): WalletIconSymbol {
  const match = walletIcons.find((icon) => icon.id === iconId);
  if (match) {
    return {
      ios: match.ios,
      android: match.android,
      web: match.web,
    };
  }
  return {
    ios: "banknote",
    android: "savings",
    web: "savings",
  };
}
