import React from "react";
import { ViewStyle } from "react-native";
import {
  SafeAreaView,
  SafeAreaViewProps,
} from "react-native-safe-area-context";

interface SafeAreaScreenProps extends Omit<SafeAreaViewProps, "children"> {
  children: React.ReactNode;
  style?: ViewStyle;
}

export default function SafeAreaScreen({
  children,
  style,
  edges = ["bottom"],
  ...props
}: SafeAreaScreenProps) {
  return (
    <SafeAreaView
      edges={edges}
      style={[{ flex: 1, backgroundColor: "#1A1D26" }, style]}
      {...props}
    >
      {children}
    </SafeAreaView>
  );
}
