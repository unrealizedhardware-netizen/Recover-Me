// app/(admin)/posts.tsx  (rename from index.tsx to posts.tsx OR keep as index.tsx —
//  the _layout already references "posts" in the tab, so rename your file accordingly)
// ✅ FIX #1: Added safe area padding
// ✅ FIX #6: Added Cloudflare image deletion when admin deletes a report

import { Ionicons } from "@expo/vector-icons";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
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
import { showAlert, showConfirm } from "../../utils/dialog";
interface Item {
  id: string;
  itemName?: string;
  itemDescription?: string;
  userEmail: string;
  imageUrls?: string[];
  createdAt: any;
}

export default function AdminPostsScreen() {
  const [activeTab, setActiveTab] = useState<"lost" | "found">("lost");
  const [lostItems, setLostItems] = useState<Item[]>([]);
  const [foundItems, setFoundItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const lostQuery = query(
      collection(db, "lostItems"),
      orderBy("createdAt", "desc"),
    );

    const foundQuery = query(
      collection(db, "foundItems"),
      orderBy("createdAt", "desc"),
    );

    const unsubscribeLost = onSnapshot(
      lostQuery,
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Item[];
        setLostItems(items);
        setLoading(false);
      },
      (error) => {
        console.error("Admin lostItems snapshot error:", error);
        setLoading(false);
        showAlert("Error", "Could not load lost reports.");
      },
    );

    const unsubscribeFound = onSnapshot(
      foundQuery,
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Item[];
        setFoundItems(items);
        setLoading(false);
      },
      (error) => {
        console.error("Admin foundItems snapshot error:", error);
        setLoading(false);
        showAlert("Error", "Could not load found reports.");
      },
    );

    return () => {
      unsubscribeLost();
      unsubscribeFound();
    };
  }, []);

  useEffect(() => {
    const currentItems = activeTab === "lost" ? lostItems : foundItems;

    if (searchQuery.trim() === "") {
      setFilteredItems(currentItems);
    } else {
      const filtered = currentItems.filter((item) => {
        const title = item.itemName || item.itemDescription || "";
        return (
          title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.userEmail?.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
      setFilteredItems(filtered);
    }
  }, [searchQuery, lostItems, foundItems, activeTab]);

  // ✅ FIX #6: Admin delete now also removes images from Cloudflare
  const handleDelete = (item: Item, type: "lost" | "found") => {
    showConfirm(
      "Delete Report",
      "Are you sure you want to delete this report? This will also delete the associated images.",
      async () => {
        try {
          const collectionName = type === "lost" ? "lostItems" : "foundItems";
          await deleteDoc(doc(db, collectionName, item.id));

          // ✅ FIX #6: Delete images from Cloudflare too
          if (item.imageUrls && item.imageUrls.length > 0) {
            for (const url of item.imageUrls) {
              await deleteFromCloudflare(url);
            }
          }

          showAlert("Success", "Report deleted successfully");
        } catch (error: any) {
          showAlert("Error", error?.message || "Failed to delete report.");
        }
      },
      "Delete",
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* ✅ FIX #1: Safe area top padding */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>All Reports</Text>
      </View>

      <View style={styles.searchContainer}>
        {/* <Text style={styles.searchIcon}>🔍</Text> */}
        <Ionicons
          name="search"
          size={20}
          color="#7E8A99"
          style={styles.searchIcon}
        />

        <TextInput
          style={styles.searchInput}
          placeholder="Search reports..."
          placeholderTextColor="#7E8A99"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.stats}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{lostItems.length}</Text>
          <Text style={styles.statLabel}>Lost Items</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{foundItems.length}</Text>
          <Text style={styles.statLabel}>Found Items</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "lost" && styles.activeTab]}
          onPress={() => setActiveTab("lost")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "lost" && styles.activeTabText,
            ]}
          >
            Lost Reports
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === "found" && styles.activeTab]}
          onPress={() => setActiveTab("found")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "found" && styles.activeTabText,
            ]}
          >
            Found Reports
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredItems}
        renderItem={({ item }) => (
          <View style={styles.listItem}>
            {item.imageUrls && item.imageUrls[0] ? (
              <Image
                source={{ uri: item.imageUrls[0] }}
                style={styles.itemImage}
              />
            ) : (
              <View style={[styles.itemImage, styles.placeholderImage]}>
                <Text style={styles.placeholderText}>📦</Text>
              </View>
            )}
            <View style={styles.itemInfo}>
              <Text style={styles.itemTitle}>
                {item.itemName || item.itemDescription}
              </Text>
              <Text style={styles.itemSubtitle}>By: {item.userEmail}</Text>
              <Text style={styles.itemSubtitle}>
                {item.createdAt?.toDate?.()?.toLocaleDateString?.() ||
                  "Recently"}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDelete(item, activeTab)}
            >
              <Text style={styles.deleteButtonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? "No matching reports" : "No reports"}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1A1D26" },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#1A1D26",
    justifyContent: "center",
    alignItems: "center",
  },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: "bold", color: "#FFFFFF" },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  searchIcon: { fontSize: 20, marginRight: 8 },
  searchInput: { flex: 1, padding: 14, color: "#FFFFFF", fontSize: 16 },
  stats: { flexDirection: "row", paddingHorizontal: 20, marginBottom: 24 },
  statCard: {
    flex: 1,
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 8,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#1E90FF",
    marginBottom: 4,
  },
  statLabel: { fontSize: 14, color: "#7E8A99" },
  tabs: { flexDirection: "row", paddingHorizontal: 20, marginBottom: 24 },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  activeTab: { borderBottomColor: "#1E90FF" },
  tabText: { fontSize: 16, fontWeight: "600", color: "#7E8A99" },
  activeTabText: { color: "#1E90FF" },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: "#1A1D26",
  },
  placeholderImage: { justifyContent: "center", alignItems: "center" },
  placeholderText: { fontSize: 24 },
  itemInfo: { flex: 1, marginLeft: 12 },
  itemTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  itemSubtitle: { fontSize: 12, color: "#7E8A99" },
  deleteButton: {
    backgroundColor: "#FF4444",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  deleteButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  emptyText: {
    textAlign: "center",
    color: "#7E8A99",
    fontSize: 16,
    marginTop: 40,
  },
});
