import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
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
import { showAlert, showConfirm } from "../../utils/dialog";
import { validateLoginForm } from "../../utils/validation";
import { colors, fonts, radii } from "../../constants/theme";

export default function LogInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const { signIn, resendVerification, resetPassword } = useAuth();
  const router = useRouter();

  const handleLogIn = async () => {
    setFormError("");

    const validationError = validateLoginForm(email, password);
    if (validationError) {
      setFormError(validationError);
      showAlert("Error", validationError);
      return;
    }

    setLoading(true);
    try {
      await signIn(email, password);
      // Route based on admin email check
      const adminEmail = (process.env.EXPO_PUBLIC_ADMIN_EMAIL || "admin@recoverme.com").toLowerCase();
      if (email.trim().toLowerCase() === adminEmail) {
        router.replace("/(admin)/users");
      } else {
        router.replace("/(tabs)");
      }
    } catch (error: any) {
      if (error.message === "EMAIL_NOT_VERIFIED") {
        showConfirm(
          "Email Not Verified",
          "Your email is not verified. Would you like to receive another verification email?",
          async () => {
            try {
              await resendVerification();
            } catch (e: any) {
              showAlert("Error", e.message);
            }
          },
          "Resend Email",
        );
      } else {
        setFormError(error.message);
        showAlert("Log In Error", error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    setFormError("");

    if (!email.trim()) {
      setFormError("Please enter your email address first.");
      showAlert("Enter Email", "Please enter your email address first");
      return;
    }

    showConfirm(
      "Reset Password",
      `Send password reset email to ${email.trim()}?`,
      async () => {
        try {
          await resetPassword(email);
          setFormError("");
          showAlert("Success", "Password reset email sent!");
        } catch (error: any) {
          const message = error.message || "Email does not exist.";
          setFormError(message);
          showAlert("Error", message);
        }
      },
      "Send",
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
            accessibilityLabel="Email"
            placeholderTextColor={colors.outline}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Password"
              accessibilityLabel="Password"
              placeholderTextColor={colors.outline}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => setShowPassword(!showPassword)}
              style={styles.toggleButton}
            >
              <Text style={styles.toggleText}>
                {showPassword ? "Hide" : "Show"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={handleForgotPassword}>
            <Text style={styles.forgotPassword}>Forgot Password?</Text>
          </TouchableOpacity>

          {!!formError && (
            <View style={styles.feedbackBox}>
              <Text style={styles.feedbackText}>{formError}</Text>
            </View>
          )}

          <TouchableOpacity hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.loginButton, loading && styles.disabledButton]}
            onPress={handleLogIn}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Log in"
          >
            {loading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.loginButtonText}>Log In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>{"Don't have an account? "}</Text>
            <Link href="/(auth)/sign-up" asChild>
              <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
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
    backgroundColor: colors.background,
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
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: fonts.regular,
    color: colors.neutral,
    marginBottom: 40,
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
    marginBottom: 16,
  },
  passwordContainer: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    marginBottom: 8,
  },
  passwordInput: {
    flex: 1,
    padding: 16,
    color: colors.onSurface,
    fontSize: 16,
    fontFamily: fonts.regular,
  },
  toggleButton: {
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
  },
  toggleText: {
    color: colors.secondary,
    fontSize: 14,
    fontFamily: fonts.semibold,
  },
  forgotPassword: {
    color: colors.secondary,
    fontSize: 14,
    fontFamily: fonts.regular,
    textAlign: "right",
    marginBottom: 24,
  },
  loginButton: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    padding: 18,
    alignItems: "center",
  },
  disabledButton: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
  },
  footerText: {
    color: colors.neutral,
    fontSize: 14,
    fontFamily: fonts.regular,
  },
  linkText: {
    color: colors.secondary,
    fontSize: 14,
    fontFamily: fonts.semibold,
  },
  feedbackBox: {
    backgroundColor: colors.errorContainer,
    borderColor: colors.error,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 16,
    padding: 12,
  },
  feedbackText: {
    color: colors.onErrorContainer,
    fontSize: 14,
    fontFamily: fonts.regular,
    lineHeight: 20,
  },
});
