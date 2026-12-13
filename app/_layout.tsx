import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Text, TouchableOpacity } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors, fonts } from "../constants/theme";
import { AuthProvider } from "../contexts/AuthContext";

function BackButton() {
  const router = useRouter();
  return (
    <TouchableOpacity hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ color: colors.onSurface, fontSize: 24 }}>←</Text>
    </TouchableOpacity>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  if (!fontsLoaded) {
    return null;
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.onSurface,
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 18 },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(admin)" />
          <Stack.Screen name="chats-inbox" />
          <Stack.Screen name="chat" />
          <Stack.Screen
            name="report-lost"
            options={{
              headerShown: true,
              title: "Report Lost Item",
              headerLeft: () => <BackButton />,
            }}
          />
          <Stack.Screen
            name="report-found"
            options={{
              headerShown: true,
              title: "Report Found Item",
              headerLeft: () => <BackButton />,
            }}
          />
          <Stack.Screen
            name="item-details"
            options={{
              headerShown: true,
              title: "Item Details",
              headerLeft: () => <BackButton />,
            }}
          />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
