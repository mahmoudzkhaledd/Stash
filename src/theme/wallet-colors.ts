import { walletColors } from "./tokens";

const foregroundByWalletColor: Record<string, string> = {
  "#FDE9A8": "#7A4A00",
  "#FAD67A": "#6B3B00",
  "#FFF1C9": "#7A5200",
  "#F3D27A": "#5E3900",
  "#FACC15": "#3F2B00",
};

export type WalletColorTheme = {
  background: string;
  foreground: string;
};

function relativeLuminance(hex: string) {
  const normalized = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  const channels = normalized.match(/.{2}/g)!.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(first: string, second: string) {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  if (firstLuminance === null || secondLuminance === null) return 0;
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function getFallbackForeground(background: string) {
  const candidates = ["#2A2000", "#FFFFFF"];
  return candidates.reduce((best, candidate) =>
    contrastRatio(background, candidate) > contrastRatio(background, best)
      ? candidate
      : best,
  );
}

export function getWalletColorTheme(
  color: string | null | undefined,
  fallback: WalletColorTheme,
): WalletColorTheme {
  if (!color) return fallback;
  const key = color.trim().toUpperCase();
  return {
    background: color,
    foreground:
      foregroundByWalletColor[key] ?? getFallbackForeground(color),
  };
}

export const walletColorOptions = walletColors.map((color) => ({
  color,
  foreground:
    foregroundByWalletColor[color] ?? getFallbackForeground(color),
}));
