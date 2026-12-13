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
import { colors, fonts, radii, shadow } from "../constants/theme";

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
        <ActivityIndicator size="large" color={colors.secondary} />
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
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View photo ${index + 1}`} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  key={index}
                  onPress={() => openImageViewer(index)}
                  activeOpacity={0.9}
                >
                  <Image
                    source={{ uri: url }}
                    style={[styles.image, { width }]}
                    resizeMode="cover"
                    onError={(e) => {
                      console.warn("Image load error:", e);
                    }}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.image, styles.placeholderImage, { width }]}>
              <Ionicons name="image-outline" size={80} color={colors.neutral} />
            </View>
          )}

          {item.imageUrls && item.imageUrls.length > 1 && (
            <View style={styles.imageCounter}>
              <Ionicons name="images-outline" size={16} color={colors.onPrimary} />
              <Text style={styles.imageCounterText}>
                {item.imageUrls.length} photos
              </Text>
            </View>
          )}

          <View style={styles.detailsCard}>
            <View style={styles.section}>
            <View
              style={[
                styles.badge,
                { backgroundColor: isLost ? colors.error : colors.secondary },
              ]}
            >
              <Text style={styles.badgeText}>{isLost ? "LOST" : "FOUND"}</Text>
            </View>

            <Text style={styles.itemTitle}>{title}</Text>

            {isLost && item.description && (
              <View style={styles.descriptionBlock}>
                <Text style={styles.sectionTitle}>Description</Text>
                <Text style={styles.description}>{item.description}</Text>
              </View>
            )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Details</Text>

              <View style={styles.detailRow}>
                <Ionicons name="calendar-outline" size={20} color={colors.neutral} />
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
                <Ionicons name="location-outline" size={20} color={colors.neutral} />
                <Text style={styles.detailLabel}>Location</Text>
                <Text style={styles.detailValue}>{location}</Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Posted By</Text>

              <View style={styles.detailRow}>
                <Ionicons name="person-outline" size={20} color={colors.neutral} />
                <Text style={styles.detailLabel}>Name</Text>
                <Text style={styles.detailValue}>{posterFullName}</Text>
              </View>

              <View style={styles.detailRow}>
                <Ionicons name="mail-outline" size={20} color={colors.neutral} />
                <Text style={styles.detailLabel}>Email</Text>
                <Text style={styles.detailValue}>
                  {item.userEmail || "Not provided"}
                </Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Contact Information</Text>

              {item.contactPhone && (
                <TouchableOpacity accessibilityRole="button"
                  style={styles.contactRow}
                  onPress={() => handleCall(item.contactPhone)}
                >
                  <Ionicons name="call" size={24} color={colors.secondary} />
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactLabel}>Phone</Text>
                    <Text style={styles.contactValue}>{item.contactPhone}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.neutral} />
                </TouchableOpacity>
              )}

              {item.userEmail && (
                <TouchableOpacity accessibilityRole="button"
                  style={styles.contactRow}
                  onPress={() => handleEmail(item.userEmail)}
                >
                  <Ionicons name="mail" size={24} color={colors.secondary} />
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactLabel}>Email</Text>
                    <Text style={styles.contactValue}>{item.userEmail}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.neutral} />
                </TouchableOpacity>
              )}

              {user && user.uid !== item.userId && (
                <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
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
                  <Ionicons name="chatbubble-ellipses" size={22} color={colors.onPrimary} />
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
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close photo viewer" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.closeButton}
              onPress={() => setIsImageViewerOpen(false)}
            >
              <Ionicons name="close" size={32} color={colors.onPrimary} />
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
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  imageGallery: {
    height: 300,
  },
  image: {
    height: 300,
    backgroundColor: colors.surfaceContainer,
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
    color: colors.onPrimary,
    fontSize: 12,
    fontFamily: fonts.semibold,
    marginLeft: 4,
  },
  detailsCard: {
    backgroundColor: colors.background,
    padding: 16,
    gap: 16,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.secondary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
  },
  badgeText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontFamily: fonts.bold,
  },
  itemTitle: {
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 24,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    ...shadow.level1,
  },
  descriptionBlock: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    fontFamily: fonts.regular,
    color: colors.onSurface,
    lineHeight: 24,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailLabel: {
    fontSize: 16,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginLeft: 12,
    flex: 1,
  },
  detailValue: {
    fontSize: 16,
    fontFamily: fonts.medium,
    color: colors.onSurface,
  },
  contactRow: {
    borderColor: colors.border,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 12,
  },
  contactInfo: {
    flex: 1,
    marginLeft: 16,
  },
  contactLabel: {
    fontSize: 12,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginBottom: 4,
  },
  contactValue: {
    fontSize: 16,
    fontFamily: fonts.medium,
    color: colors.onSurface,
  },
  chatButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    padding: 16,
    marginTop: 8,
    gap: 10,
  },
  chatButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontFamily: fonts.semibold,
  },
  imageViewerContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.95)",
    justifyContent: "center",
  },
  closeButton: {
    minHeight: 48,
    position: "absolute",
    top: 50,
    right: 20,
    zIndex: 10,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: radii.md,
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
    color: colors.onPrimary,
    fontSize: 14,
    fontFamily: fonts.semibold,
  },
});
