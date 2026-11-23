import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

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
  badgeColor = "#1E90FF",
  onPress,
}: ItemCardProps) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={styles.image} />
      ) : (
        <View style={[styles.image, styles.placeholder]}>
          <Ionicons name="image-outline" size={36} color="#7E8A99" />
        </View>
      )}
      <View style={styles.info}>
        {badgeLabel ? (
          <View style={[styles.badge, { backgroundColor: badgeColor }]}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.location} numberOfLines={1}>
          <Ionicons name="location-outline" size={12} color="#7E8A99" />{" "}
          {location}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "50%",
    padding: 8,
  },
  image: {
    width: "100%",
    height: 150,
    borderRadius: 12,
    backgroundColor: "#2D3340",
  },
  placeholder: {
    justifyContent: "center",
    alignItems: "center",
  },
  info: {
    marginTop: 8,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  title: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  location: {
    fontSize: 12,
    color: "#7E8A99",
  },
});
