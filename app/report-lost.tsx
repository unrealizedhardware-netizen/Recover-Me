import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import React, { useState } from "react";
import {
    ActivityIndicator,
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
import FormSection from "../components/FormSection";
import { uploadToCloudflare } from "../constants/cloudflare";
import { db } from "../constants/firebase";
import { useAuth } from "../contexts/AuthContext";
import { showAlert } from "../utils/dialog";
import { validateReportForm } from "../utils/validation";
import { colors, fonts, radii } from "../constants/theme";

export default function ReportLostScreen() {
  const insets = useSafeAreaInsets();
  const [itemName, setItemName] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [dateLost, setDateLost] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { user } = useAuth();
  const router = useRouter();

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

  const formatPhone = (text: string) => {
    const cleaned = text.replace(/\D/g, "");
    if (!cleaned) return "";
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

  const pickImages = async () => {
    if (imageUris.length >= 3) {
      showAlert("Limit Reached", "You can only upload up to 3 photos");
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== "granted") {
      showAlert(
        "Permission Required",
        "Please allow access to your photo library to upload images.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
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
    if (!user) {
      showAlert("Error", "Please log in first.");
      return;
    }

    const validationError = validateReportForm({
      requiredFields: [itemName, description, location, contactPhone],
      imageCount: imageUris.length,
      contactPhone,
      date: dateLost || undefined,
    });

    if (validationError) {
      showAlert("Error", validationError);
      return;
    }

    setLoading(true);
    try {
      const progress = imageUris.map(() => 0);
      setUploadProgress(0);
      const uploadPromises = imageUris.map((uri, i) =>
        uploadToCloudflare(uri, "lost_items", user.uid, (fraction) => {
          progress[i] = fraction;
          setUploadProgress(progress.reduce((a, b) => a + b, 0) / progress.length);
        }),
      );
      const imageUrls = await Promise.all(uploadPromises);

      await addDoc(collection(db, "lostItems"), {
        userId: user.uid,
        userEmail: user.email,
        userName: user.displayName || user.email || "Community Member",
        itemName: itemName.trim(),
        description: description.trim(),
        location: location.trim(),
        dateLost:
          dateLost ||
          new Date().toLocaleDateString("en-GB").replace(/\//g, "-"),
        contactPhone,
        imageUrls,
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showAlert("Success", "Lost item reported successfully!");
      router.back();
    } catch (error: any) {
      showAlert("Error", error.message);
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
          <FormSection number={1} title="Item details" hint="Tell people what you lost.">
          <Text style={styles.label}>Item Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., iPhone 14 Pro"
            accessibilityLabel="e.g., iPhone 14 Pro"
            placeholderTextColor={colors.outline}
            value={itemName}
            onChangeText={setItemName}
          />

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Color, brand, distinguishing features..."
            accessibilityLabel="Color, brand, distinguishing features..."
            placeholderTextColor={colors.outline}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
          />

          </FormSection>

          <FormSection number={2} title="Where and when">

          <Text style={styles.label}>Location Lost *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Central Park, 5th Avenue"
            accessibilityLabel="e.g., Central Park, 5th Avenue"
            placeholderTextColor={colors.outline}
            value={location}
            onChangeText={setLocation}
          />

          <Text style={styles.label}>Date Lost (DD-MM-YYYY)</Text>
          <TextInput
            style={styles.input}
            placeholder="DD-MM-YYYY"
            accessibilityLabel="DD-MM-YYYY"
            placeholderTextColor={colors.outline}
            value={dateLost}
            onChangeText={(text) => setDateLost(formatDate(text))}
            keyboardType="numeric"
            maxLength={10}
          />

          <Text style={styles.label}>Contact Phone *</Text>
          <TextInput
            style={styles.input}
            placeholder="03xx-xxxxxxx"
            accessibilityLabel="03xx-xxxxxxx"
            placeholderTextColor={colors.outline}
            value={contactPhone}
            onChangeText={(text) => setContactPhone(formatPhone(text))}
            keyboardType="phone-pad"
            maxLength={12}
          />

          </FormSection>

          <FormSection number={3} title="Photos" hint="Add 2 or 3 clear photos.">

          <Text style={styles.label}>Photos * (Minimum 2, Maximum 3)</Text>
          <View style={styles.imagesContainer}>
            {imageUris.map((uri, index) => (
              <View key={index} style={styles.imageWrapper}>
                <Image source={{ uri }} style={styles.previewImage} />
                <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.removeButton}
                  onPress={() => removeImage(index)}
                >
                  <Text style={styles.removeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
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

          </FormSection>

          <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.submitButton}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <View style={styles.submitRow}>
                <ActivityIndicator color={colors.onPrimary} />
                <Text style={styles.submitButtonText}>
                  Uploading {Math.round(uploadProgress * 100)}%
                </Text>
              </View>
            ) : (
              <Text style={styles.submitButtonText}>Submit Report</Text>
            )}
          </TouchableOpacity>
          {loading && (
            <View
              style={styles.progressTrack}
              accessibilityRole="progressbar"
              accessibilityLabel="Upload progress"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(uploadProgress * 100) }}
            >
              <View style={[styles.progressFill, { width: `${Math.round(uploadProgress * 100)}%` }]} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: fonts.semibold,
    color: colors.onSurface,
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    padding: 16,
    color: colors.onSurface,
    fontSize: 16,
    fontFamily: fonts.regular,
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
    backgroundColor: colors.error,
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  removeButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontFamily: fonts.bold,
  },
  imageButton: {
    minHeight: 48,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 16,
    alignItems: "center",
    marginTop: 16,
    borderWidth: 2,
    borderColor: colors.secondary,
    borderStyle: "dashed",
  },
  imageButtonText: {
    color: colors.secondary,
    fontSize: 16,
    fontFamily: fonts.semibold,
  },
  scrollContent: {
    paddingBottom: 80,
  },
  submitButton: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    padding: 18,
    alignItems: "center",
    marginTop: 24,
  },
  submitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: 12,
    overflow: "hidden",
  },
  progressFill: {
    height: 6,
    backgroundColor: colors.secondary,
  },
  submitButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
});
