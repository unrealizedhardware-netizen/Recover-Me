import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { type Auth, getAuth, initializeAuth } from "firebase/auth";
import { doc, getDocFromServer, getFirestore, type Firestore } from "firebase/firestore";
import { Platform } from "react-native";
import appletConfig from "../firebase-applet-config.json";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || appletConfig.apiKey || "",
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    appletConfig.authDomain ||
    "",
  projectId:
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || appletConfig.projectId || "",
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    appletConfig.storageBucket ||
    "",
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    appletConfig.messagingSenderId ||
    "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || appletConfig.appId || "",
};

const firestoreDatabaseId =
  process.env.EXPO_PUBLIC_FIREBASE_DATABASE_ID ||
  appletConfig.firestoreDatabaseId ||
  "(default)";

export const ADMIN_EMAIL = (
  process.env.EXPO_PUBLIC_ADMIN_EMAIL || "unrealizedhardware@gmail.com"
).toLowerCase();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId,
);

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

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

  db =
    firestoreDatabaseId && firestoreDatabaseId !== "(default)"
      ? getFirestore(app, firestoreDatabaseId)
      : getFirestore(app);

  const testConnection = async () => {
    try {
      await getDocFromServer(doc(db, "test", "connection"));
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("the client is offline")
      ) {
        console.error(
          "Please check your Firebase configuration: Firestore client appears offline.",
        );
      }
    }
  };
  void testConnection();
} else {
  app = getApps().length > 0 ? getApp() : initializeApp({ apiKey: "unconfigured", projectId: "unconfigured", appId: "unconfigured" });
  auth = getAuth(app);
  db = getFirestore(app);
}

export { auth, db };
export default app;
