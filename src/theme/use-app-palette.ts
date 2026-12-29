import { useColorScheme } from "nativewind";
import { palette } from "./tokens";

export function useAppPalette() {
  const { colorScheme } = useColorScheme();
  return colorScheme === "dark" ? palette.dark : palette.light;
}
