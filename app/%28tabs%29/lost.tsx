// app/(tabs)/lost.tsx
// ✅ FIX #5 & #6: Shows ALL public lost reports from all users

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

interface LostItem {
  id: string;
  itemName: string;
  location: string;
  imageUrls: string[];
  createdAt: any;
  userId: string;
}

export default function LostItemsScreen() {
  const { user, loading: authLoading } = useAuth();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<LostItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<LostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!user) return;

    // ✅ FIX #5: Show ALL active lost items publicly — removed userId filter
    const q = query(
      collection(db, "lostItems"),
      where("status", "==", "active"),
      orderBy("createdAt", "desc"),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const itemsData = snapshot.docs.map((doc) => ({
          id: doc.id,
          itemName: doc.data().itemName || "Untitled",
          location: doc.data().location || "Unknown",
          imageUrls: doc.data().imageUrls || [],
          createdAt: doc.data().createdAt,
          userId: doc.data().userId,
        }));
        setItems(itemsData);
        setFilteredItems(itemsData);
        setLoading(false);
      },
      (error) => {
        console.error("Firestore lostItems listener error:", error);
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
          item.itemName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.location.toLowerCase().includes(searchQuery.toLowerCase()),
      );
      setFilteredItems(filtered);
    }
  }, [searchQuery, items]);

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 16, 24) }]}>
        <Text style={styles.headerTitle}>Lost Items</Text>
        <TouchableOpacity
          style={styles.reportButton}
          onPress={() => router.push("/report-lost")}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.reportButtonText}>Report Lost</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color="#7E8A99"
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search lost items..."
          placeholderTextColor="#7E8A99"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredItems}
        numColumns={2}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.itemCard}
            onPress={() =>
              router.push({
                pathname: "/item-details",
                params: { itemId: item.id, type: "lost" },
              })
            }
          >
            {item.imageUrls[0] ? (
              <Image
                source={{ uri: item.imageUrls[0] }}
                style={styles.itemImage}
              />
            ) : (
              <View style={[styles.itemImage, styles.placeholderImage]}>
                <Ionicons name="image-outline" size={40} color="#7E8A99" />
              </View>
            )}
            <View style={styles.itemInfo}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.itemName}
              </Text>
              <Text style={styles.itemLocation} numberOfLines={1}>
                <Ionicons name="location-outline" size={12} color="#7E8A99" />{" "}
                {item.location}
              </Text>
            </View>
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? "No items found" : "No lost items reported yet"}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1D26",
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#1A1D26",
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
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  reportButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FF6B35",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  reportButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 4,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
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
    color: "#FFFFFF",
    fontSize: 16,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 100,
  },
  itemCard: {
    width: "50%",
    padding: 8,
  },
  itemImage: {
    width: "100%",
    height: 150,
    borderRadius: 12,
    backgroundColor: "#2D3340",
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
  },
  itemInfo: {
    marginTop: 8,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  itemLocation: {
    fontSize: 12,
    color: "#7E8A99",
  },
  emptyText: {
    textAlign: "center",
    color: "#7E8A99",
    fontSize: 16,
    marginTop: 40,
    width: "100%",
  },
});
