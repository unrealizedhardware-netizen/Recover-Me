import { Stack } from 'expo-router';
import { AuthProvider } from '../contexts/AuthContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="report-lost" />
        <Stack.Screen name="report-found" />
        <Stack.Screen name="item-details" />
        <Stack.Screen name="admin" />
      </Stack>
    </AuthProvider>
  );
}