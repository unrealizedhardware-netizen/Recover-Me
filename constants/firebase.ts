import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import { type Auth, getAuth, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "",
};

export const ADMIN_EMAIL = (
  process.env.EXPO_PUBLIC_ADMIN_EMAIL || "admin@recoverme.com"
).toLowerCase();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId,
);

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let auth: Auth;

if (Platform.OS === "web") {
  auth = getAuth(app);
} else {
  try {
    const firebaseAuthModule = require("firebase/auth") as {
      getReactNativePersistence?: (storage: unknown) => unknown;
    };
    const persistence = firebaseAuthModule.getReactNativePersistence
      ? firebaseAuthModule.getReactNativePersistence(AsyncStorage)
      : undefined;

    auth = persistence
      ? initializeAuth(app, { persistence: persistence as any })
      : getAuth(app);
  } catch {
    auth = getAuth(app);
  }
}

export { auth };
export const db = getFirestore(app);
export default app;
