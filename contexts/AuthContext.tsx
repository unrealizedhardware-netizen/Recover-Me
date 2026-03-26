import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithCredential,
  deleteUser,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, deleteDoc, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { auth, db } from '../constants/firebase';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // ⚠️ FIX 3: Google Sign-In Configuration
  // ADD BOTH Android AND iOS Client IDs
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: '225879766038-d55qef514kk1qo8v82mj1e3g8igt5692.apps.googleusercontent.com', // Web Client ID
    androidClientId: 'YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com', // Android Client ID (from google-services.json)
  //  iosClientId: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com', // iOS Client ID (if using iOS)
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      signInWithCredential(auth, credential);
    }
  }, [response]);

  const signUp = async (email: string, password: string, firstName: string, lastName: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const displayName = `${firstName} ${lastName}`;
    
    await updateProfile(userCredential.user, { displayName });
    
    await setDoc(doc(db, 'users', userCredential.user.uid), {
      email,
      firstName,
      lastName,
      displayName,
      photoURL: null,
      createdAt: new Date(),
    });

    // Sign out immediately after signup
    await firebaseSignOut(auth);
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signInWithGoogle = async () => {
    await promptAsync();
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    if (await Google.revokeAsync({ token: response?.params.id_token || '' }, { revocationEndpoint: 'https://oauth2.googleapis.com/revoke' })) {
      console.log('Google token revoked');
    }
  };

  const deleteAccount = async () => {
    if (!user) return;

    const lostQuery = query(collection(db, 'lostItems'), where('userId', '==', user.uid));
    const foundQuery = query(collection(db, 'foundItems'), where('userId', '==', user.uid));
    
    const [lostSnapshot, foundSnapshot] = await Promise.all([
      getDocs(lostQuery),
      getDocs(foundQuery)
    ]);

    const batch = writeBatch(db);
    lostSnapshot.docs.forEach(doc => batch.delete(doc.ref));
    foundSnapshot.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();

    await deleteDoc(doc(db, 'users', user.uid));
    await deleteUser(user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signInWithGoogle, signOut, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
};