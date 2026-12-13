// app/(admin)/_layout.tsx
// ✅ FIX #1: Added safe area support in admin mode (same as normal mode)

import { Tabs, Redirect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radii } from "../../constants/theme";

export default function AdminLayout() {
  const { user, loading, isAdmin } = useAuth();
  // ✅ FIX #1: Use safe area insets — same as the normal (tabs) layout
  const insets = useSafeAreaInsets();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.secondary} />
      </View>
    );
  }

  if (!user || !isAdmin) {
    return <Redirect href="/(auth)/log-in" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          // ✅ FIX #1: Respect device safe area bottom inset (notch/home bar)
          height: 84 + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 8,
          paddingHorizontal: 0,
        },
        tabBarActiveTintColor: colors.onSecondaryContainer,
        tabBarInactiveTintColor: colors.neutral,
        tabBarActiveBackgroundColor: colors.secondaryContainer,
        tabBarItemStyle: { borderRadius: radii.xl, marginHorizontal: 16, height: 66, paddingVertical: 4, justifyContent: "center" },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        // ✅ FIX #1: Prevent content from being hidden behind the tab bar
      }}>
      <Tabs.Screen
        name="users"
        options={{
          title: 'Users',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="posts"
        options={{
          title: 'Posts',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
