import { uploadToR2 } from "../constants/cloudflare";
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
import { db } from "../constants/firebase";
import { useAuth } from "../contexts/AuthContext";

export default function ReportLostScreen() {
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [dateLost, setDateLost] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const router = useRouter();

  const formatDate = (text: string) => {
    // Remove all non-digits
    const cleaned = text.replace(/\D/g, "");

    // Format as DD-MM-YYYY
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

  const formatPhone = (text: string) => {
    // Remove all non-digits
    const cleaned = text.replace(/\D/g, "");

    // If starts with 92, keep it
    // If starts with 0, replace with +92
    if (cleaned.startsWith("0")) {
      return "+92" + cleaned.slice(1);
    } else if (cleaned.startsWith("92")) {
      return "+" + cleaned;
    } else {
      return "+92" + cleaned;
    }
  };

  const validatePhone = (phone: string) => {
    const cleaned = phone.replace(/\D/g, "");
    // Must be 12 digits (92 + 10 digits)
    return cleaned.length === 12 && cleaned.startsWith("92");
  };

  const pickImages = async () => {
    if (imageUris.length >= 3) {
      Alert.alert("Limit Reached", "You can only upload up to 3 photos");
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library to upload images",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 3 - imageUris.length,
      quality: 0.7,
    });

    if (!result.canceled) {
      const newUris = result.assets.map((asset) => asset.uri);
      setImageUris([...imageUris, ...newUris].slice(0, 3));
    }
  };

  const removeImage = (index: number) => {
    setImageUris(imageUris.filter((_, i) => i !== index));
  };

  
  const handleSubmit = async () => {
    if (!itemName || !description || !location || !contactPhone) {
      Alert.alert("Error", "Please fill in all required fields");
      return;
    }

    if (!validatePhone(contactPhone)) {
      Alert.alert("Error", "Phone number must be 11 digits starting with +92");
      return;
    }

    // Validate date format DD-MM-YYYY
    if (dateLost && !/^\d{2}-\d{2}-\d{4}$/.test(dateLost)) {
      Alert.alert("Error", "Date must be in DD-MM-YYYY format");
      return;
    }

    
  const uploadImages = async (uris: string[]): Promise<string[]> => {
    const uploadPromises = uris.map(async (uri, index) => {
      const response = await fetch(uri);
      const blob = await response.blob();
      const filename = `${user?.uid}_${Date.now()}_${index}.jpg`;
      return await uploadToR2(blob, filename, "lost_items");
    });

    return await Promise.all(uploadPromises);
  };

    setLoading(true);
    try {
      let imageUrls: string[] = [];
      if (imageUris.length > 0) {
        imageUrls = await uploadImages(imageUris);
      }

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
        contactEmail: contactEmail || "",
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
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Report Lost Item</Text>
      </View>

      <ScrollView style={styles.content}>
        <TextInput
          style={styles.input}
          placeholder="Item Name *"
          placeholderTextColor="#7E8A99"
          value={itemName}
          onChangeText={setItemName}
        />

        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Description (color, brand, features) *"
          placeholderTextColor="#7E8A99"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
        />

        <TextInput
          style={styles.input}
          placeholder="Location Lost (e.g., park, street) *"
          placeholderTextColor="#7E8A99"
          value={location}
          onChangeText={setLocation}
        />

        <TextInput
          style={styles.input}
          placeholder="Date Lost (DD-MM-YYYY)"
          placeholderTextColor="#7E8A99"
          value={dateLost}
          onChangeText={(text) => setDateLost(formatDate(text))}
          keyboardType="numeric"
          maxLength={10}
        />

        <TextInput
          style={styles.input}
          placeholder="Contact Phone (+92XXXXXXXXXX) *"
          placeholderTextColor="#7E8A99"
          value={contactPhone}
          onChangeText={(text) => setContactPhone(formatPhone(text))}
          keyboardType="phone-pad"
          maxLength={13}
        />

        <TextInput
          style={styles.input}
          placeholder="Contact Email (Optional)"
          placeholderTextColor="#7E8A99"
          value={contactEmail}
          onChangeText={setContactEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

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
              ? "Add Photos (Max 3)"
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
        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1D26",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  backButton: {
    marginRight: 20,
  },
  backButtonText: {
    color: "#FFFFFF",
    fontSize: 28,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  content: {
    flex: 1,
    paddingHorizontal: 28,
  },
  input: {
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 18,
    marginBottom: 16,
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
    marginBottom: 16,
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
    fontSize: 16,
    fontWeight: "bold",
  },
  imageButton: {
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 18,
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#1E90FF",
    borderStyle: "dashed",
  },
  imageButtonText: {
    color: "#1E90FF",
    fontSize: 16,
    fontWeight: "500",
  },
  submitButton: {
    backgroundColor: "#1E90FF",
    borderRadius: 12,
    padding: 18,
    alignItems: "center",
    marginBottom: 40,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
});
