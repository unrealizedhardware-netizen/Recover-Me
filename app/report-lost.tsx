import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SafeAreaScreen from "../components/SafeAreaScreen";
import { uploadToCloudflare } from "../constants/cloudflare";
import { db } from "../constants/firebase";
import { useAuth } from "../contexts/AuthContext";

export default function ReportLostScreen() {
  const insets = useSafeAreaInsets();
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [dateLost, setDateLost] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const router = useRouter();

  // Format date to DD-MM-YYYY
  const formatDate = (text: string) => {
    const cleaned = text.replace(/\D/g, "");
    let formatted = cleaned;
    if (cleaned.length >= 2) {
      formatted = cleaned.slice(0, 2) + "-" + cleaned.slice(2);
    }
    if (cleaned.length >= 4) {
      formatted =
        cleaned.slice(0, 2) +
        "-" +
        cleaned.slice(2, 4) +
        "-" +
        cleaned.slice(4, 8);
    }
    return formatted;
  };

  // Format phone to 03xx-xxxxxxx
  const formatPhone = (text: string) => {
    const cleaned = text.replace(/\D/g, "");
    if (cleaned.startsWith("0")) {
      const number = cleaned.slice(1);
      if (number.length >= 3) {
        return "0" + number.slice(0, 3) + "-" + number.slice(3, 10);
      }
      return "0" + number;
    } else if (cleaned.startsWith("92")) {
      const number = cleaned.slice(2);
      if (number.length >= 3) {
        return "0" + number.slice(0, 3) + "-" + number.slice(3, 10);
      }
      return "0" + number;
    } else {
      if (cleaned.length >= 3) {
        return "0" + cleaned.slice(0, 3) + "-" + cleaned.slice(3, 10);
      }
      return "0" + cleaned;
    }
  };

  // Validate phone number
  const validatePhone = (phone: string) => {
    const cleaned = phone.replace(/\D/g, "");
    return cleaned.length === 11 && cleaned.startsWith("03");
  };

  // Pick images from gallery
  const pickImages = async () => {
    if (imageUris.length >= 3) {
      Alert.alert("Limit Reached", "You can only upload up to 3 photos");
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library to upload images.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      //    MediaTypeOptions: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 3 - imageUris.length,
      quality: 0.7,
    });

    if (!result.canceled) {
      const newUris = result.assets.map((asset) => asset.uri);
      setImageUris([...imageUris, ...newUris].slice(0, 3));
    }
  };

  // Remove image
  const removeImage = (index: number) => {
    setImageUris(imageUris.filter((_, i) => i !== index));
  };

  // Submit report
  const handleSubmit = async () => {
    // Validation
    if (!itemName || !description || !location || !contactPhone) {
      Alert.alert("Error", "Please fill in all required fields");
      return;
    }

    // At least 2 photos required
    if (imageUris.length < 2) {
      Alert.alert(
        "Error",
        "Please upload at least 2 photos to verify your report",
      );
      return;
    }

    // Validate phone
    if (!validatePhone(contactPhone)) {
      Alert.alert("Error", "Phone number must be in format: 03xx-xxxxxxx");
      return;
    }

    // Validate date
    if (dateLost && !/^\d{2}-\d{2}-\d{4}$/.test(dateLost)) {
      Alert.alert("Error", "Date must be in DD-MM-YYYY format");
      return;
    }

    setLoading(true);
    try {
      // Upload images to Cloudflare
      const uploadPromises = imageUris.map((uri) =>
        uploadToCloudflare(uri, "lost_items", user!.uid),
      );
      const imageUrls = await Promise.all(uploadPromises);

      // Save to Firestore
      await addDoc(collection(db, "lostItems"), {
        userId: user?.uid,
        userEmail: user?.email,
        itemName,
        description,
        location,
        dateLost:
          dateLost ||
          new Date().toLocaleDateString("en-GB").replace(/\//g, "-"),
        contactPhone,
        imageUrls,
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      Alert.alert("Success", "Lost item reported successfully!");
      router.back();
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaScreen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView
          style={styles.content}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 80 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>Item Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., iPhone 14 Pro"
            placeholderTextColor="#7E8A99"
            value={itemName}
            onChangeText={setItemName}
          />

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Color, brand, distinguishing features..."
            placeholderTextColor="#7E8A99"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
          />

          <Text style={styles.label}>Location Lost *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Central Park, 5th Avenue"
            placeholderTextColor="#7E8A99"
            value={location}
            onChangeText={setLocation}
          />

          <Text style={styles.label}>Date Lost (DD-MM-YYYY)</Text>
          <TextInput
            style={styles.input}
            placeholder="DD-MM-YYYY"
            placeholderTextColor="#7E8A99"
            value={dateLost}
            onChangeText={(text) => setDateLost(formatDate(text))}
            keyboardType="numeric"
            maxLength={10}
          />

          <Text style={styles.label}>Contact Phone *</Text>
          <TextInput
            style={styles.input}
            placeholder="03xx-xxxxxxx"
            placeholderTextColor="#7E8A99"
            value={contactPhone}
            onChangeText={(text) => setContactPhone(formatPhone(text))}
            keyboardType="phone-pad"
            maxLength={12}
          />

          <Text style={styles.label}>Photos * (Minimum 2, Maximum 3)</Text>
          <View style={styles.imagesContainer}>
            {imageUris.map((uri, index) => (
              <View key={index} style={styles.imageWrapper}>
                <Image source={{ uri }} style={styles.previewImage} />
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => removeImage(index)}
                >
                  <Text style={styles.removeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={styles.imageButton}
            onPress={pickImages}
            disabled={imageUris.length >= 3}
          >
            <Text style={styles.imageButtonText}>
              {imageUris.length === 0
                ? "Add Photos (Min 2)"
                : `Add More (${imageUris.length}/3)`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Submit Report</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1D26",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 16,
    color: "#FFFFFF",
    fontSize: 16,
  },
  textArea: {
    height: 120,
    textAlignVertical: "top",
  },
  imagesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 8,
  },
  imageWrapper: {
    position: "relative",
    marginRight: 8,
    marginBottom: 8,
  },
  previewImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  removeButton: {
    position: "absolute",
    top: -8,
    right: -8,
    backgroundColor: "#FF4444",
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  removeButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
  },
  imageButton: {
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginTop: 16,
    borderWidth: 2,
    borderColor: "#1E90FF",
    borderStyle: "dashed",
  },
  imageButtonText: {
    color: "#1E90FF",
    fontSize: 16,
    fontWeight: "600",
  },
  scrollContent: {
    paddingBottom: 80,
  },
  submitButton: {
    backgroundColor: "#1E90FF",
    borderRadius: 12,
    padding: 18,
    alignItems: "center",
    marginTop: 24,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});
