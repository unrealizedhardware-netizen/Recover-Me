import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Link, useRouter } from 'expo-router';
import { showAlert } from '../../utils/dialog';
import { validateSignupForm } from '../../utils/validation';
import { colors, fonts, radii } from "../../constants/theme";

export default function SignUpScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const { signUp } = useAuth();
  const router = useRouter();

  const handleSignUp = async () => {
    setFormError('');

    const validationError = validateSignupForm({
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
    });
    if (validationError) {
      setFormError(validationError);
      showAlert('Error', validationError);
      return;
    }

    setLoading(true);
    try {
      await signUp(email, password, firstName, lastName);
      router.replace('/(tabs)');
    } catch (error: any) {
      setFormError(error.message);
      showAlert('Sign Up Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Sign up to get started</Text>

          <View style={styles.nameRow}>
            <TextInput
              style={[styles.input, styles.nameInput]}
              placeholder="First Name"
              accessibilityLabel="First Name"
              placeholderTextColor={colors.outline}
              value={firstName}
              onChangeText={setFirstName}
              autoCapitalize="words"
            />
            <TextInput
              style={[styles.input, styles.nameInput]}
              placeholder="Last Name"
              accessibilityLabel="Last Name"
              placeholderTextColor={colors.outline}
              value={lastName}
              onChangeText={setLastName}
              autoCapitalize="words"
            />
          </View>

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
              placeholder="Password (min 8 characters)"
              accessibilityLabel="Password (min 8 characters)"
              placeholderTextColor={colors.outline}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => setShowPassword(!showPassword)}
              style={styles.toggleButton}>
              <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Confirm Password"
              accessibilityLabel="Confirm Password"
              placeholderTextColor={colors.outline}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              style={styles.toggleButton}>
              <Text style={styles.toggleText}>{showConfirmPassword ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>

          {!!formError && (
            <View style={styles.feedbackBox}>
              <Text style={styles.feedbackText}>{formError}</Text>
            </View>
          )}

          <TouchableOpacity hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.signUpButton, loading && styles.disabledButton]}
            onPress={handleSignUp}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Create account">
            {loading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.signUpButtonText}>Sign Up</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Link href="/(auth)/log-in" asChild>
              <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={styles.linkText}>Log In</Text>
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
  nameRow: {
    flexDirection: 'row',
    gap: 12,
  },
  nameInput: {
    flex: 1,
    minWidth: 0,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    marginBottom: 16,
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
  signUpButton: {
    minHeight: 48,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    padding: 18,
    alignItems: 'center',
    marginTop: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  signUpButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontFamily: fonts.bold,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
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
