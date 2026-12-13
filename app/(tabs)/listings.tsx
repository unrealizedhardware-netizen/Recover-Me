import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
    collection,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    serverTimestamp,
    updateDoc,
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
import { deleteFromCloudflare } from "../../constants/cloudflare";
import { db } from "../../constants/firebase";
import { useAuth } from "../../contexts/AuthContext";
import { showAlert, showConfirm } from "../../utils/dialog";
import { colors, fonts, radii } from "../../constants/theme";

interface Item {
  id: string;
  type: "lost" | "found";
  title: string;
  location: string;
  imageUrls: string[];
  createdAt: any;
  status?: string;
}

export default function MyListingsScreen() {
  const insets = useSafeAreaInsets();
  const [lostItems, setLostItems] = useState<Item[]>([]);
  const [foundItems, setFoundItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"lost" | "found">("lost");
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) return;

    const lostQuery = query(
      collection(db, "lostItems"),
      where("userId", "==", user.uid),
    );

    const foundQuery = query(
      collection(db, "foundItems"),
      where("userId", "==", user.uid),
    );

    const unsubscribeLost = onSnapshot(
      lostQuery,
      (lostSnapshot) => {
        const lostData = lostSnapshot.docs.map((doc) => ({
          id: doc.id,
          type: "lost" as const,
          title: doc.data().itemName || "Untitled",
          location: doc.data().location || "Unknown",
          imageUrls: doc.data().imageUrls || [],
          createdAt: doc.data().createdAt,
        }));

        setLostItems(lostData);
        setLoading(false);
      },
      (error) => {
        console.error("Firestore listings lostItems listener error:", error);
        setLoading(false);
      },
    );

    const unsubscribeFound = onSnapshot(
      foundQuery,
      (foundSnapshot) => {
        const foundData = foundSnapshot.docs.map((doc) => ({
          id: doc.id,
          type: "found" as const,
          title: doc.data().itemDescription || "Untitled",
          location: doc.data().locationFound || "Unknown",
          imageUrls: doc.data().imageUrls || [],
          createdAt: doc.data().createdAt,
        }));

        setFoundItems(foundData);
      },
      (error) => {
        console.error("Firestore listings foundItems listener error:", error);
        setLoading(false);
      },
    );

    return () => {
      unsubscribeLost();
      unsubscribeFound();
    };
  }, [user]);

  useEffect(() => {
    const currentItems = activeTab === "lost" ? lostItems : foundItems;

    if (searchQuery.trim() === "") {
      setFilteredItems(currentItems);
    } else {
      const filtered = currentItems.filter(
        (item) =>
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.location.toLowerCase().includes(searchQuery.toLowerCase()),
      );
      setFilteredItems(filtered);
    }
  }, [searchQuery, lostItems, foundItems, activeTab]);

  const markReturned = (item: Item) => {
    showConfirm(
      "Mark as returned",
      `Was "${item.title}" returned? It will disappear from the public lists.`,
      async () => {
        try {
          const collectionName = item.type === "lost" ? "lostItems" : "foundItems";
          await updateDoc(doc(db, collectionName, item.id), {
            status: "resolved",
            updatedAt: serverTimestamp(),
          });
          showAlert("Done", "Marked as returned.");
        } catch (error: any) {
          showAlert("Error", error.message);
        }
      },
      "Mark returned",
    );
  };

  const deleteItem = (
    itemId: string,
    type: "lost" | "found",
    title: string,
    imageUrls: string[],
  ) => {
    showConfirm(
      "Delete Item",
      `Are you sure you want to delete "${title}"?`,
      async () => {
        try {
          const collectionName = type === "lost" ? "lostItems" : "foundItems";
          await deleteDoc(doc(db, collectionName, itemId));

          for (const url of imageUrls) {
            await deleteFromCloudflare(url);
          }

          showAlert("Success", "Item deleted successfully");
        } catch (error: any) {
          showAlert("Error", error.message);
        }
      },
      "Delete",
      true,
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.secondary} />
      </View>
    );
  }

  const totalItems = lostItems.length + foundItems.length;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 16, 24) }]}>
        <Text style={styles.headerTitle}>My Listings</Text>
        <Text style={styles.headerSubtitle}>Total: {totalItems}</Text>
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabContainer}>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[styles.tab, activeTab === "lost" && styles.activeTab]}
          onPress={() => setActiveTab("lost")}
        >
          <Ionicons
            name="search-outline"
            size={20}
            color={activeTab === "lost" ? colors.onPrimary : colors.neutral}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "lost" && styles.activeTabText,
            ]}
          >
            Lost Items ({lostItems.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[styles.tab, activeTab === "found" && styles.activeTab]}
          onPress={() => setActiveTab("found")}
        >
          <Ionicons
            name="checkmark-circle-outline"
            size={20}
            color={activeTab === "found" ? colors.onPrimary : colors.neutral}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === "found" && styles.activeTabText,
            ]}
          >
            Found Items ({foundItems.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Add Button */}
      <View style={styles.addButtonContainer}>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.addButton}
          onPress={() =>
            router.push(activeTab === "lost" ? "/report-lost" : "/report-found")
          }
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.secondary} />
          <Text style={styles.addButtonText}>
            Report {activeTab === "lost" ? "Lost" : "Found"} Item
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color={colors.neutral}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder={`Search ${activeTab} items...`}
          placeholderTextColor={colors.outline}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Items List */}
      <FlatList
        data={filteredItems}
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            {item.imageUrls[0] ? (
              <Image
                source={{ uri: item.imageUrls[0] }}
                style={styles.itemImage}
              />
            ) : (
              <View style={[styles.itemImage, styles.placeholderImage]}>
                <Ionicons name="image-outline" size={40} color={colors.neutral} />
              </View>
            )}
            <View style={styles.itemInfo}>
              <View style={styles.itemBadge}>
                <Text style={styles.itemBadgeText}>
                  {item.status === "resolved" ? "RETURNED" : item.type.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Text style={styles.itemLocation}>
                <Ionicons name="location-outline" size={12} color={colors.neutral} />{" "}
                {item.location}
              </Text>
            </View>
            <View style={styles.itemActions}>
              <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.viewButton}
                onPress={() =>
                  router.push({
                    pathname: "/item-details",
                    params: { itemId: item.id, type: item.type },
                  })
                }
              >
                <Ionicons name="eye-outline" size={20} color={colors.secondary} />
                <Text style={styles.viewButtonText}>View</Text>
              </TouchableOpacity>
              {item.status !== "resolved" && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${item.title} as returned`}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.returnButton}
                  onPress={() => markReturned(item)}
                >
                  <Ionicons name="checkmark-circle-outline" size={20} color={colors.onSecondaryContainer} />
                  <Text style={styles.returnButtonText}>Returned</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.deleteButton}
                onPress={() =>
                  deleteItem(item.id, item.type, item.title, item.imageUrls)
                }
              >
                <Ionicons name="trash-outline" size={20} color={colors.error} />
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="list-outline" size={80} color={colors.neutral} />
            <Text style={styles.emptyText}>No {activeTab} items yet</Text>
            <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.emptyAddButton}
              onPress={() =>
                router.push(
                  activeTab === "lost" ? "/report-lost" : "/report-found",
                )
              }
            >
              <Text style={styles.emptyAddButtonText}>
                Report {activeTab === "lost" ? "Lost" : "Found"} Item
              </Text>
            </TouchableOpacity>
          </View>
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
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.onSurface,
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginTop: 4,
  },
  tabContainer: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: colors.surfaceContainer,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontFamily: fonts.semibold,
    color: colors.neutral,
    marginLeft: 6,
  },
  activeTabText: {
    color: colors.onPrimary,
  },
  addButtonContainer: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  addButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 14,
    borderWidth: 2,
    borderColor: colors.secondary,
    borderStyle: "dashed",
  },
  addButtonText: {
    fontSize: 14,
    fontFamily: fonts.semibold,
    color: colors.secondary,
    marginLeft: 8,
  },
  searchContainer: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    marginHorizontal: 20,
    marginBottom: 16,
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
    paddingBottom: 100,
  },
  itemCard: {
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 12,
  },
  itemImage: {
    width: "100%",
    height: 150,
    borderRadius: 8,
    marginBottom: 12,
    backgroundColor: colors.surfaceLow,
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
  },
  itemInfo: {
    marginBottom: 12,
  },
  itemBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  itemBadgeText: {
    fontSize: 10,
    fontFamily: fonts.bold,
    color: colors.onPrimary,
  },
  itemTitle: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 4,
  },
  itemLocation: {
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.neutral,
  },
  itemActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  viewButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceLow,
    borderRadius: radii.md,
    padding: 12,
    marginRight: 8,
  },
  returnButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: colors.secondaryContainer,
    borderRadius: radii.md,
    padding: 12,
    marginRight: 8,
  },
  returnButtonText: {
    color: colors.onSecondaryContainer,
    fontSize: 14,
    fontFamily: fonts.semibold,
  },
  viewButtonText: {
    color: colors.secondary,
    fontSize: 14,
    fontFamily: fonts.semibold,
    marginLeft: 4,
  },
  deleteButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceLow,
    borderRadius: radii.md,
    padding: 12,
  },
  deleteButtonText: {
    color: colors.error,
    fontSize: 14,
    fontFamily: fonts.semibold,
    marginLeft: 4,
  },
  emptyContainer: {
    alignItems: "center",
    marginTop: 60,
  },
  emptyText: {
    textAlign: "center",
    color: colors.neutral,
    fontSize: 16,
    fontFamily: fonts.regular,
    marginTop: 16,
    marginBottom: 24,
  },
  emptyAddButton: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  emptyAddButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
});
