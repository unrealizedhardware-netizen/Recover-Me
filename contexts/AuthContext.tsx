import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import {
    GoogleAuthProvider,
    User,
    createUserWithEmailAndPassword,
    deleteUser,
    signOut as firebaseSignOut,
    onAuthStateChanged,
    signInWithCredential,
    signInWithEmailAndPassword,
} from "firebase/auth";
import {
    collection,
    deleteDoc,
    doc,
    getDocs,
    query,
    setDoc,
    where,
    writeBatch,
} from "firebase/firestore";
import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "../constants/firebase";

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // ⚠️ STEP 3: ADD YOUR GOOGLE WEB CLIENT ID
  // Get from: Firebase Console → Authentication → Sign-in method → Google → Web SDK configuration
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId:
      "225879766038-d55qef514kk1qo8v82mj1e3g8igt5692.apps.googleusercontent.com", // ← CHANGE THIS!
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        await setDoc(
          doc(db, "users", user.uid),
          {
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            createdAt: new Date(),
          },
          { merge: true },
        );
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (response?.type === "success") {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      signInWithCredential(auth, credential);
    }
  }, [response]);

  const signUp = async (email: string, password: string) => {
    await createUserWithEmailAndPassword(auth, email, password);
  };

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signInWithGoogle = async () => {
    await promptAsync();
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  const deleteAccount = async () => {
    if (!user) return;

    // Delete user's items
    const lostQuery = query(
      collection(db, "lostItems"),
      where("userId", "==", user.uid),
    );
    const foundQuery = query(
      collection(db, "foundItems"),
      where("userId", "==", user.uid),
    );

    const [lostSnapshot, foundSnapshot] = await Promise.all([
      getDocs(lostQuery),
      getDocs(foundQuery),
    ]);

    const batch = writeBatch(db);
    lostSnapshot.docs.forEach((doc) => batch.delete(doc.ref));
    foundSnapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    // Delete user document
    await deleteDoc(doc(db, "users", user.uid));

    // Delete auth account
    await deleteUser(user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
