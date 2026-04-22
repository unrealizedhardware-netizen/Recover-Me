// import AsyncStorage from "@react-native-async-storage/async-storage";
// import { initializeApp } from "firebase/app";
// import { getReactNativePersistence, initializeAuth } from "firebase/auth";
// import { getFirestore } from "firebase/firestore";

// const firebaseConfig = {
//   apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
//   authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
//   projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
//   storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
//   messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
//   appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "",
// };

// export const ADMIN_EMAIL =
//   process.env.EXPO_PUBLIC_ADMIN_EMAIL || "admin@recoverme.com";
// export const ADMIN_PASSWORD =
//   process.env.EXPO_PUBLIC_ADMIN_PASSWORD || "Admin@123456";

// const app = initializeApp(firebaseConfig);

// // ✅ Persist auth state across app restarts on React Native
// export const auth = initializeAuth(app, {
//   persistence: getReactNativePersistence(AsyncStorage),
// });
// export const db = getFirestore(app);

// export default app;

import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import {
  getReactNativePersistence,
  initializeAuth,
  getAuth,
  browserLocalPersistence,
} from "firebase/auth";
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

export const ADMIN_EMAIL =
  process.env.EXPO_PUBLIC_ADMIN_EMAIL || "admin@recoverme.com";
export const ADMIN_PASSWORD =
  process.env.EXPO_PUBLIC_ADMIN_PASSWORD || "Admin@123456";

const app = initializeApp(firebaseConfig);

// ✅ Initialize Auth based on platform to avoid the "not a function" error
let auth;

if (Platform.OS === "web") {
  // Use standard auth for web
  auth = getAuth(app);
} else {
  // Use ReactNative persistence for iOS and Android
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
}

export { auth };
export const db = getFirestore(app);
export default app;