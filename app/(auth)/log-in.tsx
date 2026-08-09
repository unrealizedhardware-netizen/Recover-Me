import { Link } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../contexts/AuthContext";

export default function LogInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const { signIn, resendVerification, resetPassword } = useAuth();

  const handleLogIn = async () => {
    setFormError("");

    if (!email || !password) {
      setFormError("Please fill in all fields.");
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    setLoading(true);
    try {
      await signIn(email, password);
    } catch (error: any) {
      if (error.message === "EMAIL_NOT_VERIFIED") {
        Alert.alert(
          "Email Not Verified",
          "Your email is not verified. Would you like to receive another verification email?",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Resend Email",
              onPress: async () => {
                try {
                  await resendVerification();
                } catch (e: any) {
                  Alert.alert("Error", e.message);
                }
              },
            },
          ],
        );
      } else {
        setFormError(error.message);
        Alert.alert("Log In Error", error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    setFormError("");

    if (!email) {
      setFormError("Please enter your email address first.");
      Alert.alert("Enter Email", "Please enter your email address first");
      return;
    }

    Alert.alert(
      "Reset Password",
      "Send password reset email to " + email + "?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send",
          onPress: async () => {
            try {
              await resetPassword(email);
              setFormError("");
              Alert.alert("Success", "Password reset email sent!");
            } catch (error: any) {
              const message = error.message || "Email does not exist.";
              setFormError(message);
              Alert.alert("Error", message);
              console.log(error);
            }
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Log in to continue</Text>

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#7E8A99"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Password"
              placeholderTextColor="#7E8A99"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.toggleButton}
            >
              <Text style={styles.toggleText}>
                {showPassword ? "Hide" : "Show"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={handleForgotPassword}>
            <Text style={styles.forgotPassword}>Forgot Password?</Text>
          </TouchableOpacity>

          {!!formError && (
            <View style={styles.feedbackBox}>
              <Text style={styles.feedbackText}>{formError}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.loginButton, loading && styles.disabledButton]}
            onPress={handleLogIn}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Log in"
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.loginButtonText}>Log In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>{"Don't have an account? "}</Text>
            <Link href="/(auth)/sign-up" asChild>
              <TouchableOpacity>
                <Text style={styles.linkText}>Sign Up</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1A1D26",
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#7E8A99",
    marginBottom: 40,
  },
  input: {
    backgroundColor: "#2D3340",
    borderRadius: 12,
    padding: 16,
    color: "#FFFFFF",
    fontSize: 16,
    marginBottom: 16,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    borderRadius: 12,
    marginBottom: 8,
  },
  passwordInput: {
    flex: 1,
    padding: 16,
    color: "#FFFFFF",
    fontSize: 16,
  },
  toggleButton: {
    paddingHorizontal: 16,
  },
  toggleText: {
    color: "#1E90FF",
    fontSize: 14,
    fontWeight: "600",
  },
  forgotPassword: {
    color: "#1E90FF",
    fontSize: 14,
    textAlign: "right",
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: "#1E90FF",
    borderRadius: 12,
    padding: 18,
    alignItems: "center",
  },
  disabledButton: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
  },
  footerText: {
    color: "#7E8A99",
    fontSize: 14,
  },
  linkText: {
    color: "#1E90FF",
    fontSize: 14,
    fontWeight: "600",
  },
  feedbackBox: {
    backgroundColor: "rgba(255, 68, 68, 0.12)",
    borderColor: "#FF4444",
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
    padding: 12,
  },
  feedbackText: {
    color: "#FFB4B4",
    fontSize: 14,
    lineHeight: 20,
  },
});
