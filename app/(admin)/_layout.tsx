// app/(admin)/_layout.tsx
// ✅ FIX #1: Added safe area support in admin mode (same as normal mode)

import { Tabs, Redirect } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AdminLayout() {
  const { user, loading, isAdmin } = useAuth();
  // ✅ FIX #1: Use safe area insets — same as the normal (tabs) layout
  const insets = useSafeAreaInsets();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1A1D26' }}>
        <ActivityIndicator size="large" color="#1E90FF" />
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
          backgroundColor: '#1A1D26',
          borderTopWidth: 1,
          borderTopColor: '#2D3340',
          // ✅ FIX #1: Respect device safe area bottom inset (notch/home bar)
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 8,
          paddingHorizontal: 0,
        },
        tabBarActiveTintColor: '#1E90FF',
        tabBarInactiveTintColor: '#7E8A99',
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        // ✅ FIX #1: Prevent content from being hidden behind the tab bar
        sceneContainerStyle: {
          paddingBottom: insets.bottom,
        },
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
