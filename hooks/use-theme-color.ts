/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useColorScheme } from "./use-color-scheme";

const Colors = {
  light: {
    text: "#11181C",
    background: "#FFFFFF",
    tint: "#1E90FF",
    icon: "#687076",
    tabIconDefault: "#687076",
    tabIconSelected: "#1E90FF",
  },
  dark: {
    text: "#ECEDEE",
    background: "#1A1D26",
    tint: "#FFFFFF",
    icon: "#9BA1A6",
    tabIconDefault: "#9BA1A6",
    tabIconSelected: "#1E90FF",
  },
};

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof Colors.light & keyof typeof Colors.dark,
) {
  const theme = useColorScheme() ?? "light";
  const colorFromProps = props[theme];

  if (colorFromProps) {
    return colorFromProps;
  } else {
    return Colors[theme][colorName];
  }
}
