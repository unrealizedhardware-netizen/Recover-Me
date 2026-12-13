import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, radii, shadow } from "../constants/theme";

interface FormSectionProps {
  number: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}

// A white card with a numbered title, used to group the fields of the report forms.
export default function FormSection({ number, title, hint, children }: FormSectionProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {number}. {title}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={styles.divider} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
    ...shadow.level1,
  },
  title: {
    fontSize: 18,
    lineHeight: 26,
    fontFamily: fonts.semibold,
    color: colors.onSurface,
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: 12,
    marginBottom: 2,
  },
});
