import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { ActivityIndicator, View } from 'react-native';

export default function AuthLayout() {
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1A1D26' }}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  if (user) {
    if (isAdmin) {
      return <Redirect href="/(admin)/users" />;
    }
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
      <Stack.Screen name="log-in" />
      <Stack.Screen name="sign-up" />
    </Stack>
  );
}