// Serene Recovery design system (from the Stitch export). One place for every colour, font, radius and shadow.
export const colors = {
  background: "#F8F9FF",
  surface: "#FFFFFF",
  surfaceLow: "#EFF4FF",
  surfaceContainer: "#E5EEFF",
  surfaceHigh: "#DCE9FF",
  inputFill: "#F8FAFC",
  border: "#E2E8F0",
  outline: "#74777D",
  outlineVariant: "#C4C6CD",
  onSurface: "#0B1C30",
  onSurfaceVariant: "#44474C",
  neutral: "#64748B",
  primary: "#041627",
  onPrimary: "#FFFFFF",
  primaryContainer: "#1A2B3C",
  onPrimaryContainer: "#8192A7",
  secondary: "#276865",
  onSecondary: "#FFFFFF",
  secondaryContainer: "#ACEBE7",
  onSecondaryContainer: "#2C6C6A",
  error: "#BA1A1A",
  onError: "#FFFFFF",
  errorContainer: "#FFDAD6",
  onErrorContainer: "#93000A",
  scrim: "rgba(11, 28, 48, 0.6)",
} as const;

export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const radii = { sm: 4, md: 8, lg: 16, xl: 24, full: 9999 } as const;

export const spacing = { xs: 4, base: 8, sm: 12, gutter: 16, margin: 20, md: 24, lg: 48, xl: 80 } as const;

export const shadow = {
  level1: {
    shadowColor: "#1A2B3C",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  level2: {
    shadowColor: "#1A2B3C",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
} as const;

// Minimum touch target (Android and WCAG recommend 44 to 48).
export const TOUCH = 48;
