const { palette } = require('./src/theme/palette');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        stash: {
          light: {
            background: palette.light.background,
            surface: palette.light.surface,
            subtle: palette.light.subtleFill,
            border: palette.light.border,
            secondary: palette.light.secondaryText,
            primary: palette.light.primary,
            primaryText: palette.light.textOnPrimary,
            accent: palette.light.accent,
            accentText: palette.light.accentText,
            danger: palette.light.danger,
            text: palette.light.text,
          },
          dark: {
            background: palette.dark.background,
            surface: palette.dark.surface,
            subtle: palette.dark.subtleFill,
            border: palette.dark.border,
            secondary: palette.dark.secondaryText,
            primary: palette.dark.primary,
            primaryText: palette.dark.textOnPrimary,
            accent: palette.dark.accent,
            accentText: palette.dark.accentText,
            danger: palette.dark.danger,
            text: palette.dark.text,
          },
        },
      },
      borderRadius: {
        card: '24px',
        control: '16px',
      },
      spacing: {
        grid: '8px',
      },
      fontFamily: {
        inter: ['Inter'],
        'inter-medium': ['Inter-Medium'],
        'inter-semibold': ['Inter-SemiBold'],
        'inter-bold': ['Inter-Bold'],
      },
    },
  },
  plugins: [],
};
