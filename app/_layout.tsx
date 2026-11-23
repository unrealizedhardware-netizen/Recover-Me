import { Stack, useRouter } from "expo-router";
import { Text, TouchableOpacity } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../contexts/AuthContext";

function BackButton() {
  const router = useRouter();
  return (
    <TouchableOpacity onPress={() => router.back()} style={{ padding: 10 }}>
      <Text style={{ color: "#FFFFFF", fontSize: 24 }}>←</Text>
    </TouchableOpacity>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle: { backgroundColor: "#1A1D26" },
            headerTintColor: "#FFFFFF",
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
