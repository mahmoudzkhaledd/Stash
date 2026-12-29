export type ThemePalette = {
  light: {
    background: string;
    surface: string;
    subtleFill: string;
    border: string;
    secondaryText: string;
    primary: string;
    textOnPrimary: string;
    accent: string;
    accentText: string;
    danger: string;
    gradientStart: string;
    gradientEnd: string;
    text: string;
  };
  dark: {
    background: string;
    surface: string;
    subtleFill: string;
    border: string;
    secondaryText: string;
    primary: string;
    textOnPrimary: string;
    accent: string;
    accentText: string;
    danger: string;
    gradientStart: string;
    gradientEnd: string;
    text: string;
  };
};

export type LayoutTokens = {
  cardRadius: number;
  controlRadius: number;
  grid: number;
  minTouchTarget: number;
};

export const palette: ThemePalette;
export const layoutTokens: LayoutTokens;
export const walletColors: string[];
