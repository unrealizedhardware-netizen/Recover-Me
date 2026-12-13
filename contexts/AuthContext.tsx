import React, { createContext, useContext, useEffect, useRef, useState } from "react";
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
  sendEmailVerification,
  sendPasswordResetEmail,
} from "firebase/auth";
import {
  doc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  getDoc,
  updateDoc,
  serverTimestamp,
  type DocumentReference,
} from "firebase/firestore";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { auth, db, ADMIN_EMAIL, isFirebaseConfigured } from "../constants/firebase";
import { deleteFromCloudflare, deleteUserPhotos } from "../constants/cloudflare";
import { showAlert } from "../utils/dialog";

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  resendVerification: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

async function commitDeletesInChunks(refs: DocumentReference[]): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < refs.length; i += chunkSize) {
    const batch = writeBatch(db);
    refs.slice(i, i + chunkSize).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const unverifiedUserRef = useRef<User | null>(null);

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || "";
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || "";
  const hasGoogleConfig =
    Platform.OS === "android"
      ? Boolean(androidClientId)
      : Platform.OS === "ios"
        ? Boolean(iosClientId)
        : Boolean(webClientId);

  const [, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: webClientId || "unconfigured-client-id",
    webClientId: webClientId || "unconfigured-client-id",
    androidClientId: androidClientId || "unconfigured-client-id",
    iosClientId: iosClientId || "unconfigured-client-id",
  });

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userEmail = firebaseUser.email?.toLowerCase() || "";

        if (userEmail === ADMIN_EMAIL) {
          setUser(firebaseUser);
          setIsAdmin(true);
          setLoading(false);
          return;
        }

        const isGoogleUser = firebaseUser.providerData[0]?.providerId === "google.com";
        if (isGoogleUser || firebaseUser.emailVerified) {
          setUser(firebaseUser);
          setIsAdmin(false);
        } else {
          setUser(null);
          setIsAdmin(false);
        }
      } else {
        setUser(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (response?.type === "success") {
      const { id_token } = response.params;
      if (!id_token) return;
      const credential = GoogleAuthProvider.credential(id_token);

      signInWithCredential(auth, credential)
        .then(async (result) => {
          const userRef = doc(db, "users", result.user.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              email: (result.user.email || "").toLowerCase(),
              displayName: result.user.displayName || "User",
              photoURL: result.user.photoURL || null,
              firstName: result.user.displayName?.split(" ")[0] || "User",
              lastName: result.user.displayName?.split(" ").slice(1).join(" ") || "",
              emailVerified: true,
              verificationEmailsSent: 0,
              lastVerificationSent: null,
              passwordResetEmailsSent: 0,
              lastPasswordResetSent: null,
              createdAt: serverTimestamp(),
              lastLogin: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              emailVerified: true,
              lastLogin: serverTimestamp(),
            });
          }
        })
        .catch((error) => {
          showAlert("Google Sign-In Error", error.message);
        });
    }
  }, [response]);

  const signUp = async (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ) => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();

      await updateProfile(userCredential.user, { displayName });
      await sendEmailVerification(userCredential.user);

      await setDoc(doc(db, "users", userCredential.user.uid), {
        email: cleanEmail,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        displayName,
        photoURL: null,
        emailVerified: false,
        verificationEmailsSent: 1,
        lastVerificationSent: new Date(),
        passwordResetEmailsSent: 0,
        lastPasswordResetSent: null,
        createdAt: serverTimestamp(),
        lastLogin: null,
      });

      await firebaseSignOut(auth);

      showAlert(
        "Verification Email Sent!",
        `Check your inbox at ${cleanEmail} and click the verification link. After verifying, you can log in.`,
      );
    } catch (error: any) {
      if (error.code === "auth/email-already-in-use") {
        throw new Error("This email is already registered. Please log in instead.");
      } else if (error.code === "auth/weak-password") {
        throw new Error("Password is too weak. Use at least 8 characters.");
      } else if (error.code === "auth/invalid-email") {
        throw new Error("Invalid email address.");
      } else {
        throw new Error(error.message);
      }
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const cleanEmail = email.trim();
      const inputEmail = cleanEmail.toLowerCase();

      const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);

      if (inputEmail === ADMIN_EMAIL) {
        setIsAdmin(true);
        return;
      }

      if (!userCredential.user.emailVerified) {
        unverifiedUserRef.current = userCredential.user;
        await firebaseSignOut(auth);
        throw new Error("EMAIL_NOT_VERIFIED");
      }

      const userRef = doc(db, "users", userCredential.user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const displayName = userCredential.user.displayName || inputEmail.split("@")[0] || "User";
        const parts = displayName.trim().split(/\s+/);
        await setDoc(userRef, {
          email: inputEmail,
          firstName: parts[0] || "User",
          lastName: parts.slice(1).join(" "),
          displayName,
          photoURL: userCredential.user.photoURL || null,
          emailVerified: true,
          verificationEmailsSent: 0,
          lastVerificationSent: null,
          passwordResetEmailsSent: 0,
          lastPasswordResetSent: null,
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          emailVerified: true,
          lastLogin: serverTimestamp(),
        });
      }

      setIsAdmin(false);
    } catch (error: any) {
      if (error.message === "EMAIL_NOT_VERIFIED") {
        throw error;
      } else if (
        error.code === "auth/user-not-found" ||
        error.code === "auth/invalid-credential"
      ) {
        throw new Error("Invalid email or password.");
      } else if (error.code === "auth/wrong-password") {
        throw new Error("Incorrect password.");
      } else {
        throw new Error(error.message);
      }
    }
  };

  const signInWithGoogle = async () => {
    if (!hasGoogleConfig) {
      showAlert(
        "Use Email & Password",
        "Google native OAuth client ID is not configured for this build. Please sign in with Email & Password on Android, or use Google Sign-In on the web app.",
      );
      return;
    }
    await promptAsync();
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setIsAdmin(false);
  };

  const resendVerification = async () => {
    try {
      const targetUser = auth.currentUser ?? unverifiedUserRef.current;

      if (!targetUser) {
        throw new Error("Please log in first to resend verification email.");
      }

      if (targetUser.emailVerified) {
        showAlert(
          "Already Verified",
          "Your email is already verified. You can log in now.",
        );
        return;
      }

      const userDoc = await getDoc(doc(db, "users", targetUser.uid));
      const userData = userDoc.data();

      const emailsSent = userData?.verificationEmailsSent || 0;
      const lastSent = userData?.lastVerificationSent?.toDate
        ? userData.lastVerificationSent.toDate()
        : userData?.lastVerificationSent instanceof Date
          ? userData.lastVerificationSent
          : null;

      if (lastSent) {
        const hoursSinceLastEmail =
          (new Date().getTime() - lastSent.getTime()) / (1000 * 60 * 60);

        if (hoursSinceLastEmail < 24 && emailsSent >= 5) {
          throw new Error(
            "Maximum 5 verification emails allowed per 24 hours. Please try again later.",
          );
        }

        await updateDoc(doc(db, "users", targetUser.uid), {
          verificationEmailsSent: hoursSinceLastEmail >= 24 ? 1 : emailsSent + 1,
          lastVerificationSent: new Date(),
        });
      } else {
        await updateDoc(doc(db, "users", targetUser.uid), {
          verificationEmailsSent: 1,
          lastVerificationSent: new Date(),
        });
      }

      await sendEmailVerification(targetUser);
      const newCount =
        lastSent &&
        (new Date().getTime() - lastSent.getTime()) / (1000 * 60 * 60) >= 24
          ? 1
          : emailsSent + 1;
      showAlert("Success", `Verification email sent! (${newCount}/5 today)`);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const resetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const deleteAccount = async () => {
    if (!user) return;

    try {
      const uid = user.uid;
      const lastSignInMs = user.metadata.lastSignInTime
        ? new Date(user.metadata.lastSignInTime).getTime()
        : 0;
      if (Date.now() - lastSignInMs > 4 * 60 * 1000) {
        throw new Error(
          "For security, please log out and log back in before deleting your account.",
        );
      }

      const [lostSnapshot, foundSnapshot, chatsSnapshot] = await Promise.all([
        getDocs(query(collection(db, "lostItems"), where("userId", "==", uid))),
        getDocs(query(collection(db, "foundItems"), where("userId", "==", uid))),
        getDocs(query(collection(db, "chats"), where("participants", "array-contains", uid))),
      ]);

      const messageRefs: DocumentReference[] = [];
      for (const chatDoc of chatsSnapshot.docs) {
        const msgsSnap = await getDocs(
          query(
            collection(db, "chats", chatDoc.id, "messages"),
            where("senderId", "==", uid),
          ),
        );
        msgsSnap.docs.forEach((m) => messageRefs.push(m.ref));
      }
      await commitDeletesInChunks(messageRefs);

      const mediaToDelete: string[] = [];
      const topRefs: DocumentReference[] = [];
      lostSnapshot.docs.forEach((d) => {
        const urls = d.data().imageUrls;
        if (Array.isArray(urls)) mediaToDelete.push(...urls);
        topRefs.push(d.ref);
      });
      foundSnapshot.docs.forEach((d) => {
        const urls = d.data().imageUrls;
        if (Array.isArray(urls)) mediaToDelete.push(...urls);
        topRefs.push(d.ref);
      });
      topRefs.push(doc(db, "users", uid));

      await commitDeletesInChunks(topRefs);
      await Promise.all([
        deleteUserPhotos(uid),
        ...mediaToDelete.map((url) => deleteFromCloudflare(url)),
      ]);

      await deleteUser(user);

      showAlert(
        "Account Deleted",
        "Your account and all data have been permanently deleted.",
      );
    } catch (error: any) {
      if (error.code === "auth/requires-recent-login") {
        throw new Error(
          "For security, please log out and log back in before deleting your account.",
        );
      }
      throw new Error(error.message);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        deleteAccount,
        resendVerification,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
