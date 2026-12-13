// app/(admin)/profile.tsx
// ✅ FIX #1: Added safe area top padding so content is not hidden behind the status bar

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showAlert, showConfirm } from '../../utils/dialog';
import { colors, fonts, radii } from "../../constants/theme";

export default function AdminProfileScreen() {
  const { signOut } = useAuth();
  // ✅ FIX #1: Get safe area insets for proper spacing
  const insets = useSafeAreaInsets();

  const handleLogOut = () => {
    showConfirm(
      'Log Out',
      'Are you sure you want to log out?',
      async () => {
        try {
          await signOut();
        } catch (error: any) {
          showAlert('Error', error?.message || 'Failed to log out.');
        }
      },
      'Log Out',
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <View style={styles.avatarContainer}>
          <Ionicons name="shield-checkmark" size={60} color={colors.secondary} />
        </View>
        <Text style={styles.name}>Admin</Text>
        <Text style={styles.role}>Administrator</Text>
      </View>

      <View style={styles.content}>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={styles.logoutButton} onPress={handleLogOut}>
          <Ionicons name="log-out-outline" size={24} color={colors.error} />
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    alignItems: 'center',
    paddingBottom: 40,
  },
  avatarContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  name: {
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.secondary,
  },
  content: {
    paddingHorizontal: 20,
  },
  logoutButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.error,
  },
  logoutButtonText: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.error,
    marginLeft: 8,
  },
});
