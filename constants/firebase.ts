import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// ⚠️ STEP 1: REPLACE WITH YOUR FIREBASE CONFIG
// Get from: Firebase Console → Project Settings → General → Your apps → Web app
const firebaseConfig = {
  apiKey: "AIzaSyBkPg8Om9PXT79eS4I3C7JMDNpf1Ai4qdU",
  authDomain: "recover-me-db863.firebaseapp.com",
  projectId: "recover-me-db863",
  storageBucket: "recover-me-db863.firebasestorage.app",
  messagingSenderId: "225879766038",
  appId: "1:225879766038:web:fd2d1432cd33756011b137"
};

// ⚠️ STEP 2: SET YOUR ADMIN EMAIL
export const ADMIN_EMAIL = "admin@recoverme.com"; // ← CHANGE THIS!

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Enable offline persistence
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.log('Persistence failed: Multiple tabs open');
  } else if (err.code === 'unimplemented') {
    console.log('Persistence not available');
  }
});

export default app;