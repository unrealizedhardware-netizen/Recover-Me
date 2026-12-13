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

interface Item {
  id: string;
  type: "lost" | "found";
  title: string;
  location: string;
  imageUrls: string[];
  createdAt: any;
  userId: string;
}

function getCreatedMillis(createdAt: any): number {
  if (createdAt && typeof createdAt.toMillis === "function") {
    return createdAt.toMillis();
  }
  return Date.now();
}

export default function HomeScreen() {
  const { user, loading: authLoading } = useAuth();
  const insets = useSafeAreaInsets();
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!user) return;

    const lostQuery = query(
      collection(db, "lostItems"),
      where("status", "==", "active"),
      orderBy("createdAt", "desc"),
    );

    const foundQuery = query(
      collection(db, "foundItems"),
      where("status", "==", "active"),
      orderBy("createdAt", "desc"),
    );

    const unsubscribeLost = onSnapshot(
      lostQuery,
      (lostSnapshot) => {
        const lostItems = lostSnapshot.docs.map((doc) => ({
          id: doc.id,
          type: "lost" as const,
          title: doc.data().itemName || "Untitled",
          location: doc.data().location || "Unknown",
          imageUrls: doc.data().imageUrls || [],
          createdAt: doc.data().createdAt,
          userId: doc.data().userId,
        }));

        setAllItems((prev) => {
          const foundItems = prev.filter((item) => item.type === "found");
          return [...lostItems, ...foundItems].sort(
            (a, b) => getCreatedMillis(b.createdAt) - getCreatedMillis(a.createdAt),
          );
        });
        setLoading(false);
      },
      (error) => {
        console.error("Firestore lostItems listener error:", error);
        setLoading(false);
      },
    );

    const unsubscribeFound = onSnapshot(
      foundQuery,
      (foundSnapshot) => {
        const foundItems = foundSnapshot.docs.map((doc) => ({
          id: doc.id,
          type: "found" as const,
          title: doc.data().itemDescription || "Untitled",
          location: doc.data().locationFound || "Unknown",
          imageUrls: doc.data().imageUrls || [],
          createdAt: doc.data().createdAt,
          userId: doc.data().userId,
        }));

        setAllItems((prev) => {
          const lostItems = prev.filter((item) => item.type === "lost");
          return [...lostItems, ...foundItems].sort(
            (a, b) => getCreatedMillis(b.createdAt) - getCreatedMillis(a.createdAt),
          );
        });
        setLoading(false);
      },
      (error) => {
        console.error("Firestore foundItems listener error:", error);
        setLoading(false);
      },
    );

    return () => {
      unsubscribeLost();
      unsubscribeFound();
    };
  }, [user]);

  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredItems(allItems);
    } else {
      const q = searchQuery.toLowerCase();
      const filtered = allItems.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q),
      );
      setFilteredItems(filtered);
    }
  }, [searchQuery, allItems]);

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
        <Text style={styles.headerTitle}>Recover Me</Text>
        <Text style={styles.headerSubtitle}>All Active Reports</Text>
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
          placeholder="Search items..."
          accessibilityLabel="Search items..."
          placeholderTextColor={colors.outline}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <Text style={styles.sectionTitle}>
        All Listings ({filteredItems.length})
      </Text>

      <FlatList
        data={filteredItems}
        renderItem={({ item }) => (
          <ItemCard
            title={item.title}
            location={item.location}
            imageUrl={item.imageUrls[0]}
            badgeLabel={item.type === "lost" ? "Lost" : "Found"}
            badgeColor={item.type === "lost" ? colors.error : colors.secondary}
            onPress={() =>
              router.push({
                pathname: "/item-details",
                params: { itemId: item.id, type: item.type },
              })
            }
          />
        )}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? "No items found" : "No active reports yet"}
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
  headerSubtitle: {
    fontSize: 13,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginTop: 2,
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
  sectionTitle: {
    fontSize: 18,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginLeft: 20,
    marginBottom: 16,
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
