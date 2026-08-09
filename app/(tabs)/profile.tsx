import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { updateProfile } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  deleteFromCloudflare,
  uploadToCloudflare,
} from "../../constants/cloudflare";
import { db } from "../../constants/firebase";
import { useAuth } from "../../contexts/AuthContext";

interface UserData {
  firstName: string;
  lastName: string;
  email: string;
  photoURL: string | null;
}

export default function ProfileScreen() {
  const { user, signOut, deleteAccount } = useAuth();
  const router = useRouter();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const loadUserData = useCallback(async () => {
    if (!user) return;

    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserData({
          firstName: data.firstName || "User",
          lastName: data.lastName || "",
          email: data.email || user.email || "",
          photoURL: data.photoURL || null,
        });
      }
    } catch (error: any) {
      console.error("Error loading user data:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  const changePhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      //     MediaTypeOptions: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0]) {
      setUploadingPhoto(true);
      try {
        // Delete old photo if exists
        if (userData?.photoURL) {
          await deleteFromCloudflare(userData.photoURL);
        }

        // Upload new photo
        const photoURL = await uploadToCloudflare(
          result.assets[0].uri,
          "profile_photos",
          user!.uid,
        );

        // Update Firestore
        await setDoc(
          doc(db, "users", user!.uid),
          { photoURL },
          { merge: true },
        );

        // Update Auth profile
        await updateProfile(user!, { photoURL });

        setUserData({ ...userData!, photoURL });
        Alert.alert("Success", "Profile picture updated!");
      } catch (error: any) {
        Alert.alert("Error", error.message);
      } finally {
        setUploadingPhoto(false);
      }
    }
  };

  const handleLogOut = async () => {
    if (Platform.OS === "web") {
      // 1. Browsers use window.confirm
      if (window.confirm("Are you sure you want to log out?")) {
        try {
          await signOut();
        } catch (error: any) {
          alert(error.message);
        }
      }
    } else {
      // 2. Mobile uses Alert.alert
      Alert.alert("Log Out", "Are you sure you want to log out?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: async () => {
            try {
              await signOut();
            } catch (error: any) {
              Alert.alert("Error", error.message);
            }
          },
        },
      ]);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "Are you sure you want to permanently delete your account? This will delete all your data including posts and photos. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteAccount();
            } catch (error: any) {
              Alert.alert("Error", error.message);
            }
          },
        },
      ],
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={changePhoto} style={styles.photoContainer}>
          {uploadingPhoto ? (
            <ActivityIndicator size="large" color="#1E90FF" />
          ) : userData?.photoURL ? (
            <Image source={{ uri: userData.photoURL }} style={styles.photo} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoInitial}>
                {userData?.firstName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.photoEditBadge}>
            <Ionicons name="camera" size={16} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
        <Text style={styles.name}>
          {userData?.firstName} {userData?.lastName}
        </Text>
        <Text style={styles.email}>{userData?.email}</Text>
      </View>

      <View style={styles.content}>
        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="person-outline" size={24} color="#FFFFFF" />
          <View style={styles.menuItemText}>
            <Text style={styles.menuItemTitle}>Name</Text>
            <Text style={styles.menuItemSubtitle}>
              {userData?.firstName} {userData?.lastName}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem}>
          <Ionicons name="mail-outline" size={24} color="#FFFFFF" />
          <View style={styles.menuItemText}>
            <Text style={styles.menuItemTitle}>Email</Text>
            <Text style={styles.menuItemSubtitle}>{userData?.email}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => router.push("/chats-inbox")}
        >
          <Ionicons name="chatbubbles-outline" size={24} color="#FFFFFF" />
          <View style={styles.menuItemText}>
            <Text style={styles.menuItemTitle}>Messages</Text>
            <Text style={styles.menuItemSubtitle}>View all conversations</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#7E8A99" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogOut}>
          <Ionicons name="log-out-outline" size={24} color="#1E90FF" />
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={handleDeleteAccount}
        >
          <Ionicons name="trash-outline" size={24} color="#FF4444" />
          <Text style={styles.deleteButtonText}>Delete Account</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1D26",
  },
  scrollContent: {
    paddingBottom: 120,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#1A1D26",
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
    backgroundColor: "#1E90FF",
    justifyContent: "center",
    alignItems: "center",
  },
  photoInitial: {
    fontSize: 48,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  photoEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#1E90FF",
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#1A1D26",
  },
  name: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: "#7E8A99",
  },
  content: {
    paddingHorizontal: 20,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  menuItemText: {
    marginLeft: 16,
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 12,
    color: "#7E8A99",
    marginBottom: 4,
  },
  menuItemSubtitle: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "500",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 18,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#1E90FF",
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1E90FF",
    marginLeft: 8,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 18,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#FF4444",
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FF4444",
    marginLeft: 8,
  },
});
