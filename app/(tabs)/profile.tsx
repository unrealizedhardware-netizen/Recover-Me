import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { updateProfile } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ADMIN_EMAIL, db, storage } from "../../constants/firebase";
import { useAuth } from "../../contexts/AuthContext";
import { uploadToR2 } from "../../constants/cloudflare";

export default function ProfileScreen() {
  const { user, signOut, deleteAccount } = useAuth();
  const router = useRouter();
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserData();
  }, [user]);

  const loadUserData = async () => {
    if (!user) return;

    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        setUserData(userDoc.data());
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    } finally {
      setLoading(false);
    }
  };

  const changeProfilePicture = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled && result.assets[0]) {
      setLoading(true);
      try {
        // Delete old photo if exists
        if (
          userData?.photoURL &&
          !userData.photoURL.includes("googleusercontent.com")
        ) {
          try {
            const oldRef = ref(storage, userData.photoURL);
            await deleteObject(oldRef);
          } catch (error) {
            console.log("No old photo to delete");
          }
        }

        const uploadImages = async (uris: string[]): Promise<string[]> => {
          const uploadPromises = uris.map(async (uri, index) => {
            const response = await fetch(uri);
            const blob = await response.blob();
            const filename = `${user?.uid}_${Date.now()}_${index}.jpg`;
            return await uploadToR2(blob, filename, "profile_photos");
          });

          return await Promise.all(uploadPromises);
        };

        // Upload new photo
        const response = await fetch(result.assets[0].uri);
        const blob = await response.blob();
        const filename = `profile_photos/${user?.uid}.jpg`;
        const storageRef = ref(storage, filename);
        await uploadBytes(storageRef, blob);
        const photoURL = await getDownloadURL(storageRef);

        // Update Firestore
        await updateDoc(doc(db, "users", user!.uid), { photoURL });

        // Update Auth profile
        await updateProfile(user!, { photoURL });

        setUserData({ ...userData, photoURL });
        Alert.alert("Success", "Profile picture updated!");
      } catch (error: any) {
        Alert.alert("Error", error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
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
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This will permanently delete your account and all your listings. This action cannot be undone.",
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

  const isAdmin = user?.email === ADMIN_EMAIL;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.profileSection}>
          <TouchableOpacity onPress={changeProfilePicture}>
            {userData?.photoURL || user?.photoURL ? (
              <Image
                source={{ uri: userData?.photoURL || user?.photoURL }}
                style={styles.avatarImage}
              />
            ) : (
              <View style={styles.avatarContainer}>
                <Text style={styles.avatarText}>
                  {(
                    userData?.firstName?.[0] ||
                    user?.email?.[0] ||
                    "?"
                  ).toUpperCase()}
                </Text>
              </View>
            )}
            <Text style={styles.changePhotoText}>Tap to change</Text>
          </TouchableOpacity>

          <Text style={styles.nameText}>
            {userData?.displayName ||
              `${userData?.firstName} ${userData?.lastName}` ||
              "User"}
          </Text>
          <Text style={styles.emailText}>{user?.email}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push("/(tabs)/listings")}
          >
            <Text style={styles.menuItemText}>My Listings</Text>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          {isAdmin && (
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => router.push("/admin")}
            >
              <Text style={styles.menuItemText}>Admin Panel</Text>
              <Text style={styles.arrow}>›</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>

          <TouchableOpacity style={styles.menuItem} onPress={handleSignOut}>
            <Text style={styles.menuItemText}>Sign Out</Text>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, styles.dangerItem]}
            onPress={handleDeleteAccount}
          >
            <Text style={styles.dangerText}>Delete Account</Text>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Recover Me v1.0.0</Text>
          <Text style={styles.footerText}>Made with ❤️ for lost items</Text>
        </View>
      </ScrollView>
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
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  content: {
    flex: 1,
  },
  profileSection: {
    alignItems: "center",
    paddingVertical: 32,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#1E90FF",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarText: {
    fontSize: 40,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  changePhotoText: {
    fontSize: 12,
    color: "#1E90FF",
    marginTop: 8,
    textAlign: "center",
  },
  nameText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: 16,
  },
  emailText: {
    fontSize: 14,
    color: "#7E8A99",
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7E8A99",
    marginBottom: 12,
    textTransform: "uppercase",
  },
  menuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 18,
    marginBottom: 8,
  },
  menuItemText: {
    fontSize: 16,
    color: "#FFFFFF",
  },
  dangerItem: {
    backgroundColor: "#2D1F1F",
  },
  dangerText: {
    fontSize: 16,
    color: "#FF4444",
  },
  arrow: {
    fontSize: 20,
    color: "#7E8A99",
  },
  footer: {
    alignItems: "center",
    paddingVertical: 32,
    paddingBottom: 100,
  },
  footerText: {
    fontSize: 12,
    color: "#7E8A99",
    marginBottom: 4,
  },
});
