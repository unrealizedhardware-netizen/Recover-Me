import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, fonts, radii, shadow } from "../constants/theme";

interface ItemCardProps {
  title: string;
  location: string;
  imageUrl?: string;
  badgeLabel?: string;
  badgeColor?: string;
  onPress: () => void;
}

export default function ItemCard({
  title,
  location,
  imageUrl,
  badgeLabel,
  badgeColor = colors.secondary,
  onPress,
}: ItemCardProps) {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`${badgeLabel ? badgeLabel + ": " : ""}${title}, ${location}. Open details`}
    >
      <View>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} />
        ) : (
          <View style={[styles.image, styles.placeholder]}>
            <Ionicons name="image-outline" size={44} color={colors.outline} />
          </View>
        )}
        {badgeLabel ? (
          <View style={[styles.badge, { backgroundColor: badgeColor }]}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={16} color={colors.secondary} />
          <Text style={styles.location} numberOfLines={1}>
            {location}
          </Text>
        </View>
        <View style={styles.cta}>
          <Text style={styles.ctaText}>View details</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    marginBottom: 16,
    ...shadow.level1,
  },
  image: {
    width: "100%",
    height: 200,
    backgroundColor: colors.surfaceContainer,
  },
  placeholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  badgeText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontFamily: fonts.semibold,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  info: {
    padding: 16,
    gap: 8,
  },
  title: {
    fontSize: 18,
    lineHeight: 26,
    fontFamily: fonts.semibold,
    color: colors.onSurface,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  location: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fonts.regular,
    color: colors.neutral,
  },
  cta: {
    minHeight: 44,
    marginTop: 4,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontSize: 14,
    fontFamily: fonts.medium,
    color: colors.onSurface,
  },
});
