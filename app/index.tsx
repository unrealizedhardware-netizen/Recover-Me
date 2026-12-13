import { Redirect } from "expo-router";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { resolveInitialRoute } from "../utils/auth-routing";
import { colors } from "../constants/theme";

export default function IndexRoute() {
  const { user, loading, isAdmin } = useAuth();
  const target = resolveInitialRoute({
    loading,
    user: user ? { uid: user.uid } : null,
    isAdmin,
  });

  if (target === "LOADING") {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.secondary} />
      </View>
    );
  }

  return <Redirect href={target} />;
}
