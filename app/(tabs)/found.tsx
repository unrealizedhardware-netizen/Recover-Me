// app/(tabs)/found.tsx
// ✅ FIX #5 & #6: Shows ALL public found reports from all users

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
    collection,
    onSnapshot,
    orderBy,
    query,
    where,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { db } from "../../constants/firebase";
import { useAuth } from "../../contexts/AuthContext";
import { colors, fonts, radii } from "../../constants/theme";
import ItemCard from "../../components/ItemCard";

interface FoundItem {
  id: string;
  itemDescription: string;
  locationFound: string;
  imageUrls: string[];
  createdAt: any;
  userId: string;
}

export default function FoundItemsScreen() {
  const { user, loading: authLoading } = useAuth();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<FoundItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<FoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!user) return;

    // ✅ FIX #5: Show ALL active found items publicly — removed userId filter
    const q = query(
      collection(db, "foundItems"),
      where("status", "==", "active"),
      orderBy("createdAt", "desc"),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const itemsData = snapshot.docs.map((doc) => ({
          id: doc.id,
          itemDescription: doc.data().itemDescription || "Untitled",
          locationFound: doc.data().locationFound || "Unknown",
          imageUrls: doc.data().imageUrls || [],
          createdAt: doc.data().createdAt,
          userId: doc.data().userId,
        }));
        setItems(itemsData);
        setFilteredItems(itemsData);
        setLoading(false);
      },
      (error) => {
        console.error("Firestore foundItems listener error:", error);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredItems(items);
    } else {
      const filtered = items.filter(
        (item) =>
          item.itemDescription.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.locationFound.toLowerCase().includes(searchQuery.toLowerCase()),
      );
      setFilteredItems(filtered);
    }
  }, [searchQuery, items]);

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.secondary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 16, 24) }]}>
        <Text style={styles.headerTitle}>Found Items</Text>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.reportButton}
          onPress={() => router.push("/report-found")}
        >
          <Ionicons name="add" size={20} color={colors.onPrimary} />
          <Text style={styles.reportButtonText}>Report Found</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color={colors.neutral}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search found items..."
          accessibilityLabel="Search found items..."
          placeholderTextColor={colors.outline}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredItems}
        renderItem={({ item }) => (
          <ItemCard
            title={item.itemDescription}
            location={item.locationFound}
            imageUrl={item.imageUrls[0]}
            badgeLabel={"Found"}
            badgeColor={colors.secondary}
            onPress={() =>
              router.push({
                pathname: "/item-details",
                params: { itemId: item.id, type: "found" },
              })
            }
          />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? "No items found" : "No found items reported yet"}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontFamily: fonts.bold,
    color: colors.onSurface,
  },
  reportButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.secondary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.md,
  },
  reportButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontFamily: fonts.semibold,
    marginLeft: 4,
  },
  searchContainer: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    padding: 14,
    color: colors.onSurface,
    fontSize: 16,
    fontFamily: fonts.regular,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 100,
  },
  emptyText: {
    textAlign: "center",
    color: colors.neutral,
    fontSize: 16,
    fontFamily: fonts.regular,
    marginTop: 40,
    width: "100%",
  },
});
