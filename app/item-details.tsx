import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Linking,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import SafeAreaScreen from "../components/SafeAreaScreen";
import { db } from "../constants/firebase";
import { useAuth } from "../contexts/AuthContext";
import { showAlert } from "../utils/dialog";

interface ItemData {
  id: string;
  userId: string;
  userEmail: string;
  userName?: string;
  contactPhone: string;
  imageUrls: string[];
  status: string;
  createdAt: any;
  updatedAt: any;
  itemName?: string;
  itemDescription?: string;
  description?: string;
  location?: string;
  locationFound?: string;
  dateLost?: string;
  dateFound?: string;
}

export default function ItemDetailsScreen() {
  const params = useLocalSearchParams();
  const itemId = Array.isArray(params.itemId) ? params.itemId[0] : params.itemId;
  const type = Array.isArray(params.type) ? params.type[0] : params.type;
  const { width } = useWindowDimensions();
  const modalScrollRef = useRef<ScrollView>(null);

  const [item, setItem] = useState<ItemData | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const router = useRouter();
  const { user } = useAuth();

  const loadItem = useCallback(async () => {
    if (!itemId) {
      setLoading(false);
      return;
    }
    try {
      const collectionName = type === "lost" ? "lostItems" : "foundItems";
      const docRef = doc(db, collectionName, itemId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const itemData: ItemData = {
          id: docSnap.id,
          ...docSnap.data(),
        } as ItemData;
        setItem(itemData);

        if (itemData.userId && user?.uid === itemData.userId) {
          try {
            const userDocRef = doc(db, "users", itemData.userId);
            const userDocSnap = await getDoc(userDocRef);
            if (userDocSnap.exists()) {
              setUserData(userDocSnap.data());
            }
          } catch {
            // Non-owner reads of /users/{uid} are intentionally restricted by Firestore rules
          }
        }
      } else {
        showAlert("Error", "Item not found");
        router.back();
      }
    } catch (error: any) {
      showAlert("Error", error.message);
    } finally {
      setLoading(false);
    }
  }, [itemId, router, type, user?.uid]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  useEffect(() => {
    if (isImageViewerOpen) {
      const timer = setTimeout(() => {
        modalScrollRef.current?.scrollTo({
          x: selectedImageIndex * width,
          y: 0,
          animated: false,
        });
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isImageViewerOpen, selectedImageIndex, width]);

  const handleCall = async (phone: string) => {
    try {
      const url = `tel:${phone}`;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showAlert("Phone Number", phone);
      }
    } catch {
      showAlert("Phone Number", phone);
    }
  };

  const handleEmail = async (email: string) => {
    try {
      const url = `mailto:${email}`;
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showAlert("Email Address", email);
      }
    } catch {
      showAlert("Email Address", email);
    }
  };

  const openImageViewer = (index: number) => {
    setSelectedImageIndex(index);
    setIsImageViewerOpen(true);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  if (!item) {
    return null;
  }

  const isLost = type === "lost";
  const title = isLost ? item.itemName : item.itemDescription;
  const location = isLost ? item.location : item.locationFound;
  const posterFullName =
    userData?.displayName ||
    [userData?.firstName, userData?.lastName].filter(Boolean).join(" ").trim() ||
    item.userName ||
    item.userEmail ||
    "Community Member";

  return (
    <SafeAreaScreen>
      <View style={styles.container}>
        <ScrollView style={styles.scrollView}>
          {item.imageUrls && item.imageUrls.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.imageGallery}
            >
              {item.imageUrls.map((url: string, index: number) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => openImageViewer(index)}
                  activeOpacity={0.9}
                >
                  <Image
                    source={{ uri: url }}
                    style={[styles.image, { width }]}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.image, styles.placeholderImage, { width }]}>
              <Ionicons name="image-outline" size={80} color="#7E8A99" />
            </View>
          )}

          {item.imageUrls && item.imageUrls.length > 1 && (
            <View style={styles.imageCounter}>
              <Ionicons name="images-outline" size={16} color="#FFFFFF" />
              <Text style={styles.imageCounterText}>
                {item.imageUrls.length} photos
              </Text>
            </View>
          )}

          <View style={styles.detailsCard}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{isLost ? "LOST" : "FOUND"}</Text>
            </View>

            <Text style={styles.itemTitle}>{title}</Text>

            {isLost && item.description && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Description</Text>
                <Text style={styles.description}>{item.description}</Text>
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Details</Text>

              <View style={styles.detailRow}>
                <Ionicons name="calendar-outline" size={20} color="#7E8A99" />
                <Text style={styles.detailLabel}>
                  {isLost ? "Date Lost" : "Date Found"}
                </Text>
                <Text style={styles.detailValue}>
                  {isLost
                    ? item.dateLost || "Recently"
                    : item.dateFound ||
                      item.createdAt
                        ?.toDate?.()
                        ?.toLocaleDateString?.("en-GB") ||
                      "Recently"}
                </Text>
              </View>

              <View style={styles.detailRow}>
                <Ionicons name="location-outline" size={20} color="#7E8A99" />
                <Text style={styles.detailLabel}>Location</Text>
                <Text style={styles.detailValue}>{location}</Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Posted By</Text>

              <View style={styles.detailRow}>
                <Ionicons name="person-outline" size={20} color="#7E8A99" />
                <Text style={styles.detailLabel}>Name</Text>
                <Text style={styles.detailValue}>{posterFullName}</Text>
              </View>

              <View style={styles.detailRow}>
                <Ionicons name="mail-outline" size={20} color="#7E8A99" />
                <Text style={styles.detailLabel}>Email</Text>
                <Text style={styles.detailValue}>
                  {item.userEmail || "Not provided"}
                </Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Contact Information</Text>

              {item.contactPhone && (
                <TouchableOpacity
                  style={styles.contactRow}
                  onPress={() => handleCall(item.contactPhone)}
                >
                  <Ionicons name="call" size={24} color="#1E90FF" />
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactLabel}>Phone</Text>
                    <Text style={styles.contactValue}>{item.contactPhone}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#7E8A99" />
                </TouchableOpacity>
              )}

              {item.userEmail && (
                <TouchableOpacity
                  style={styles.contactRow}
                  onPress={() => handleEmail(item.userEmail)}
                >
                  <Ionicons name="mail" size={24} color="#1E90FF" />
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactLabel}>Email</Text>
                    <Text style={styles.contactValue}>{item.userEmail}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#7E8A99" />
                </TouchableOpacity>
              )}

              {user && user.uid !== item.userId && (
                <TouchableOpacity
                  style={styles.chatButton}
                  onPress={() =>
                    router.push({
                      pathname: "/chat",
                      params: {
                        itemId: item.id,
                        itemTitle: title || "Item",
                        ownerId: item.userId,
                        ownerName: posterFullName,
                      },
                    })
                  }
                >
                  <Ionicons name="chatbubble-ellipses" size={22} color="#FFFFFF" />
                  <Text style={styles.chatButtonText}>Chat with Owner</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
          <View style={{ height: 100 }} />
        </ScrollView>

        <Modal
          visible={isImageViewerOpen}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setIsImageViewerOpen(false)}
        >
          <View style={styles.imageViewerContainer}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsImageViewerOpen(false)}
            >
              <Ionicons name="close" size={32} color="#FFFFFF" />
            </TouchableOpacity>

            <ScrollView
              ref={modalScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(ev) => {
                const idx = Math.round(ev.nativeEvent.contentOffset.x / width);
                setSelectedImageIndex(idx);
              }}
            >
              {item.imageUrls?.map((url: string, index: number) => (
                <View key={index} style={[styles.fullImageContainer, { width }]}>
                  <Image
                    source={{ uri: url }}
                    style={[styles.fullImage, { width }]}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </ScrollView>

            <View style={styles.imageIndicator}>
              <Text style={styles.imageIndicatorText}>
                {selectedImageIndex + 1} / {item.imageUrls?.length || 0}
              </Text>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1D26",
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#1A1D26",
    justifyContent: "center",
    alignItems: "center",
  },
  imageGallery: {
    height: 300,
  },
  image: {
    height: 300,
    backgroundColor: "#2D3340",
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
  },
  imageCounter: {
    position: "absolute",
    top: 260,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  imageCounterText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
  },
  detailsCard: {
    backgroundColor: "#1A1D26",
    padding: 24,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#1E90FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "bold",
  },
  itemTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: "#FFFFFF",
    lineHeight: 24,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#2D3340",
  },
  detailLabel: {
    fontSize: 16,
    color: "#7E8A99",
    marginLeft: 12,
    flex: 1,
  },
  detailValue: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "500",
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  contactInfo: {
    flex: 1,
    marginLeft: 16,
  },
  contactLabel: {
    fontSize: 12,
    color: "#7E8A99",
    marginBottom: 4,
  },
  contactValue: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "500",
  },
  chatButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E90FF",
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    gap: 10,
  },
  chatButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  imageViewerContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    justifyContent: "center",
  },
  closeButton: {
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 20,
    padding: 8,
  },
  fullImageContainer: {
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  fullImage: {
    height: "80%",
  },
  imageIndicator: {
    position: "absolute",
    bottom: 40,
    alignSelf: "center",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  imageIndicatorText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
