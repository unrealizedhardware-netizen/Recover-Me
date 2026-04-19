// // Import Firebase v9+ SDK
// import { initializeApp } from 'firebase/app';
// import { getAuth } from 'firebase/auth';
// import { getFirestore } from 'firebase/firestore';

// // Read environment variables directly
// const firebaseConfig = {
//   apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
//   authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
//   projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
//   storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
//   messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
//   appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
// };

// // Admin email from environment
// export const ADMIN_EMAIL = process.env.EXPO_PUBLIC_ADMIN_EMAIL || '';

// // Initialize Firebase
// const app = initializeApp(firebaseConfig);

// // Initialize services
// export const auth = getAuth(app);
// export const db = getFirestore(app);

// export default app;

// import { initializeApp } from "firebase/app";
// import { getAuth } from "firebase/auth";

// const firebaseConfig = {
//   apiKey: "AIzaSyBkPg8Om9PXT79eS4I3C7JMDNpf1Ai4qdU",
//   authDomain: "recover-me-db863.firebaseapp.com",
//   projectId: "recover-me-db863",
//   storageBucket: "recover-me-db863.firebasestorage.app",
//   messagingSenderId: "225879766038",
//   appId: "1:225879766038:web:fd2d1432cd33756011b137",
// };

// const app = initializeApp(firebaseConfig);
// export const auth = getAuth(app);

// // Import Firebase SDK
// import { initializeApp } from 'firebase/app';
// import { getAuth } from 'firebase/auth';
// import { getFirestore } from 'firebase/firestore';

// // === FIREBASE CONFIGURATION ===
// // Read directly from process.env (Expo handles EXPO_PUBLIC_ prefix automatically)
// const firebaseConfig = {
//   apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
//   authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
//   projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
//   storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
//   messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
//   appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
// };

// // === VALIDATE CONFIG ===
// // Check if all required fields are present
// const requiredFields = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
// const missingFields = requiredFields.filter(field => !firebaseConfig[field as keyof typeof firebaseConfig]);

// if (missingFields.length > 0) {
//   console.error('❌ FIREBASE CONFIG ERROR: Missing fields:', missingFields);
//   console.error('❌ Check your .env file and make sure all EXPO_PUBLIC_FIREBASE_* variables are set');
//   throw new Error(`Firebase configuration incomplete. Missing: ${missingFields.join(', ')}`);
// }

// // === ADMIN EMAIL ===
// export const ADMIN_EMAIL = process.env.EXPO_PUBLIC_ADMIN_EMAIL || '';

// // === INITIALIZE FIREBASE ===
// const app = initializeApp(firebaseConfig);

// // === INITIALIZE SERVICES ===
// export const auth = getAuth(app);
// export const db = getFirestore(app);

// // Log success (for debugging)
// console.log('✅ Firebase initialized successfully');
// console.log('📧 Admin email:', ADMIN_EMAIL || 'Not set');

// export default app;

// import { initializeApp } from 'firebase/app';
// import { getAuth } from 'firebase/auth';
// import { getFirestore } from 'firebase/firestore';

// const firebaseConfig = {
//   apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
//   authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
//   projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
//   storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
//   messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
//   appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
// };

// export const ADMIN_EMAIL = process.env.EXPO_PUBLIC_ADMIN_EMAIL || 'admin@recoverme.com';
// export const ADMIN_PASSWORD = process.env.EXPO_PUBLIC_ADMIN_PASSWORD || 'Admin@123456';

// const app = initializeApp(firebaseConfig);

// export const auth = getAuth(app);
// export const db = getFirestore(app);

// export default app;

// import { initializeApp } from 'firebase/app';
// import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
// import { getFirestore } from 'firebase/firestore';
// import AsyncStorage from '@react-native-async-storage/async-storage';

// const firebaseConfig = {
//   apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
//   authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
//   projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
//   storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
//   messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
//   appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
// };

// export const ADMIN_EMAIL = process.env.EXPO_PUBLIC_ADMIN_EMAIL || 'admin@recoverme.com';
// export const ADMIN_PASSWORD = process.env.EXPO_PUBLIC_ADMIN_PASSWORD || 'Admin@123456';

// const app = initializeApp(firebaseConfig);

// // Initialize Auth with AsyncStorage persistence
// export const auth = initializeAuth(app, {
//   persistence: getReactNativePersistence(AsyncStorage)
// });

// export const db = getFirestore(app);

// export default app;

import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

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

// ✅ Persist auth state across app restarts on React Native
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
export const db = getFirestore(app);

export default app;
