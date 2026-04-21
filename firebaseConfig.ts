import { initializeApp } from "firebase/app";
import { browserLocalPersistence, initializeAuth } from "firebase/auth";
import { enableIndexedDbPersistence, getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { Platform } from "react-native";

let persistence: any = browserLocalPersistence;

// Setup persistence based on platform
if (Platform.OS !== "web") {
  try {
    const { getReactNativePersistence } = require("firebase/auth");
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    persistence = getReactNativePersistence(AsyncStorage);
  } catch (error) {
    console.warn(
      "Native persistence unavailable, falling back to browser persistence",
    );
  }
}

// ⚠️ STEP 1: REPLACE WITH YOUR FIREBASE CONFIG
// Get this from: Firebase Console → Project Settings → Web App
const firebaseConfig = {
  apiKey: "AIzaSyBkPg8Om9PXT79eS4I3C7JMDNpf1Ai4qdU", // ← CHANGE THIS
  authDomain: "recover-me-db863.firebaseapp.com", // ← CHANGE THIS
  projectId: "recover-me-db863", // ← CHANGE THIS
  storageBucket: "recover-me-db863.firebasestorage.app", // ← CHANGE THIS
  messagingSenderId: "225879766038", // ← CHANGE THIS
  appId: "1:225879766038:web:fd2d1432cd33756011b137", // ← CHANGE THIS
};

// ⚠️ STEP 2: SET YOUR ADMIN EMAIL
export const ADMIN_EMAIL = "admin@recoverme.com"; // ← CHANGE THIS

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services with platform-specific persistence
export const auth = initializeAuth(app, {
  persistence: persistence,
});
export const db = getFirestore(app);
export const storage = getStorage(app);

// Enable offline persistence
try {
  enableIndexedDbPersistence(db);
} catch (err: any) {
  if (err.code === "failed-precondition") {
    console.log("Persistence failed");
  } else if (err.code === "unimplemented") {
    console.log("Persistence not available");
  }
}

export default app;
