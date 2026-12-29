import { Text, type TextProps } from "react-native";

type AppTextProps = TextProps & {
  variant?: "body" | "caption" | "title" | "headline";
};

const fonts = {
  body: "Inter",
  caption: "Inter-Medium",
  title: "Inter-SemiBold",
  headline: "Inter-Bold",
};

export function AppText({
  variant = "body",
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[{ fontFamily: fonts[variant] }, style]}
    />
  );
}
