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
import { db } from "../../constants/firebase";
import { useAuth } from "../../contexts/AuthContext";

interface Item {
  id: string;
  type: "lost" | "found";
  title: string;
  location: string;
  imageUrls: string[];
  createdAt: any;
  userId: string;
}

export default function HomeScreen() {
  const { user, loading: authLoading } = useAuth();
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!user) return;

    const lostQuery = query(
      collection(db, "lostItems"),
      where("userId", "==", user.uid),
      where("status", "==", "active"),
      orderBy("createdAt", "desc"),
    );

    const foundQuery = query(
      collection(db, "foundItems"),
      where("userId", "==", user.uid),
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
          const combined = [...lostItems, ...foundItems].sort(
            (a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis(),
          );
          setFilteredItems(combined);
          return combined;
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
          const combined = [...lostItems, ...foundItems].sort(
            (a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis(),
          );
          setFilteredItems(combined);
          return combined;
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
      const filtered = allItems.filter(
        (item) =>
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.location.toLowerCase().includes(searchQuery.toLowerCase()),
      );
      setFilteredItems(filtered);
    }
  }, [searchQuery, allItems]);

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Recover Me</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push("/report-lost")}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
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
          placeholder="Search items..."
          placeholderTextColor="#7E8A99"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <Text style={styles.sectionTitle}>All Listings</Text>

      <FlatList
        data={filteredItems}
        numColumns={2}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.itemCard}
            onPress={() =>
              router.push({
                pathname: "/item-details",
                params: { itemId: item.id, type: item.type },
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
              <View style={styles.itemBadge}>
                <Text style={styles.itemBadgeText}>
                  {item.type.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.itemLocation} numberOfLines={1}>
                <Ionicons name="location-outline" size={12} color="#7E8A99" />{" "}
                {item.location}
              </Text>
            </View>
          </TouchableOpacity>
        )}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? "No items found" : "No items reported yet"}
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
  addButton: {
    backgroundColor: "#1E90FF",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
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
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginLeft: 20,
    marginBottom: 16,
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
  itemBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#1E90FF",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  itemBadgeText: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#FFFFFF",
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
