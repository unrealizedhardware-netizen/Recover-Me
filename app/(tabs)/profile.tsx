import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { updateProfile } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  deleteFromCloudflare,
  uploadToCloudflare,
} from "../../constants/cloudflare";
import { db } from "../../constants/firebase";
import { useAuth } from "../../contexts/AuthContext";
import { showAlert, showConfirm } from "../../utils/dialog";
import { colors, fonts, radii } from "../../constants/theme";

interface UserData {
  firstName: string;
  lastName: string;
  email: string;
  photoURL: string | null;
}

export default function ProfileScreen() {
  const { user, signOut, deleteAccount } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const loadUserData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    const fallbackNameParts = (user.displayName || "User").trim().split(/\s+/);
    const fallback: UserData = {
      firstName: fallbackNameParts[0] || "User",
      lastName: fallbackNameParts.slice(1).join(" "),
      email: user.email || "",
      photoURL: user.photoURL || null,
    };

    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserData({
          firstName: data.firstName || fallback.firstName,
          lastName: data.lastName ?? fallback.lastName,
          email: data.email || fallback.email,
          photoURL: data.photoURL || fallback.photoURL,
        });
      } else {
        setUserData(fallback);
      }
    } catch (error: any) {
      console.error("Error loading user data:", error);
      setUserData(fallback);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  const changePhoto = async () => {
    if (!user) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      showAlert(
        "Permission Required",
        "Please allow access to your photo library",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0]) {
      setUploadingPhoto(true);
      try {
        const oldPhotoUrl = userData?.photoURL;
        const photoURL = await uploadToCloudflare(
          result.assets[0].uri,
          "profile_photos",
          user.uid,
        );

        await setDoc(
          doc(db, "users", user.uid),
          { photoURL },
          { merge: true },
        );

        await updateProfile(user, { photoURL });

        if (oldPhotoUrl) {
          await deleteFromCloudflare(oldPhotoUrl);
        }

        setUserData((prev) =>
          prev
            ? { ...prev, photoURL }
            : {
                firstName: "User",
                lastName: "",
                email: user.email || "",
                photoURL,
              },
        );
        showAlert("Success", "Profile picture updated!");
      } catch (error: any) {
        showAlert("Error", error.message);
      } finally {
        setUploadingPhoto(false);
      }
    }
  };

  const handleLogOut = () => {
    showConfirm(
      "Log Out",
      "Are you sure you want to log out?",
      async () => {
        try {
          await signOut();
        } catch (error: any) {
          showAlert("Error", error.message);
        }
      },
      "Log Out",
      true,
    );
  };

  const handleDeleteAccount = () => {
    showConfirm(
      "Delete Account",
      "Are you sure you want to permanently delete your account? This will delete all your data including posts and photos. This action cannot be undone.",
      async () => {
        try {
          await deleteAccount();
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

  const initial = (userData?.firstName || user?.email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 24, 48) }]}>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={changePhoto} style={styles.photoContainer}>
          {uploadingPhoto ? (
            <ActivityIndicator size="large" color={colors.secondary} />
          ) : userData?.photoURL ? (
            <Image source={{ uri: userData.photoURL }} style={styles.photo} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoInitial}>{initial}</Text>
            </View>
          )}
          <View style={styles.photoEditBadge}>
            <Ionicons name="camera" size={16} color={colors.onPrimary} />
          </View>
        </TouchableOpacity>
        <Text style={styles.name}>
          {userData?.firstName} {userData?.lastName}
        </Text>
        <Text style={styles.email}>{userData?.email}</Text>
      </View>

      <View style={styles.content}>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem}>
          <Ionicons name="person-outline" size={24} color={colors.onSurface} />
          <View style={styles.menuItemText}>
            <Text style={styles.menuItemTitle}>Name</Text>
            <Text style={styles.menuItemSubtitle}>
              {userData?.firstName} {userData?.lastName}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity accessibilityRole="button" style={styles.menuItem}>
          <Ionicons name="mail-outline" size={24} color={colors.onSurface} />
          <View style={styles.menuItemText}>
            <Text style={styles.menuItemTitle}>Email</Text>
            <Text style={styles.menuItemSubtitle}>{userData?.email}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity accessibilityRole="button"
          style={styles.menuItem}
          onPress={() => router.push("/chats-inbox")}
        >
          <Ionicons name="chatbubbles-outline" size={24} color={colors.onSurface} />
          <View style={styles.menuItemText}>
            <Text style={styles.menuItemTitle}>Messages</Text>
            <Text style={styles.menuItemSubtitle}>View all conversations</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.neutral} />
        </TouchableOpacity>

        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={styles.logoutButton} onPress={handleLogOut}>
          <Ionicons name="log-out-outline" size={24} color={colors.secondary} />
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>

        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.deleteButton}
          onPress={handleDeleteAccount}
        >
          <Ionicons name="trash-outline" size={24} color={colors.error} />
          <Text style={styles.deleteButtonText}>Delete Account</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: 120,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    alignItems: "center",
    paddingTop: 80,
    paddingBottom: 40,
  },
  photoContainer: {
    position: "relative",
    marginBottom: 16,
  },
  photo: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  photoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primaryContainer,
    justifyContent: "center",
    alignItems: "center",
  },
  photoInitial: {
    fontSize: 48,
    fontFamily: fonts.bold,
    color: colors.onPrimary,
  },
  photoEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: colors.primaryContainer,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: colors.background,
  },
  name: {
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.neutral,
  },
  content: {
    paddingHorizontal: 20,
  },
  menuItem: {
    borderColor: colors.border,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 12,
  },
  menuItemText: {
    marginLeft: 16,
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 12,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginBottom: 4,
  },
  menuItemSubtitle: {
    fontSize: 16,
    fontFamily: fonts.medium,
    color: colors.onSurface,
  },
  logoutButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 18,
    marginTop: 20,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  logoutButtonText: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.secondary,
    marginLeft: 8,
  },
  deleteButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 18,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.error,
  },
  deleteButtonText: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.error,
    marginLeft: 8,
  },
});
