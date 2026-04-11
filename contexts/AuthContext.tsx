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
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  writeBatch,
  getDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, ADMIN_EMAIL, ADMIN_PASSWORD } from '../constants/firebase';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';
import { deleteUserPhotos } from '../constants/cloudflare';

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
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [verificationEmailCount, setVerificationEmailCount] = useState(0);
  const [lastVerificationTime, setLastVerificationTime] = useState<Date | null>(null);

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const adminEmail = ADMIN_EMAIL.toLowerCase();
        const userEmail = firebaseUser.email?.toLowerCase() || '';
        
        // Admin bypass email verification
        if (userEmail === adminEmail) {
          setUser(firebaseUser);
          setIsAdmin(true);
          setLoading(false);
          return;
        }

        // Regular users must verify email
        const isGoogleUser = firebaseUser.providerData[0]?.providerId === 'google.com';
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
    if (response?.type === 'success') {
      const { id_token } = response.params;
      const credential = GoogleAuthProvider.credential(id_token);
      
      signInWithCredential(auth, credential)
        .then(async (result) => {
          await setDoc(doc(db, 'users', result.user.uid), {
            email: result.user.email,
            displayName: result.user.displayName,
            photoURL: result.user.photoURL,
            firstName: result.user.displayName?.split(' ')[0] || '',
            lastName: result.user.displayName?.split(' ').slice(1).join(' ') || '',
            emailVerified: true,
            createdAt: serverTimestamp(),
          }, { merge: true });
        })
        .catch((error) => {
          Alert.alert('Google Sign-In Error', error.message);
        });
    }
  }, [response]);

  const signUp = async (email: string, password: string, firstName: string, lastName: string) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const displayName = `${firstName} ${lastName}`;
      
      await updateProfile(userCredential.user, { displayName });
      await sendEmailVerification(userCredential.user);
      
      // Track verification email count
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        email,
        firstName,
        lastName,
        displayName,
        photoURL: null,
        emailVerified: false,
        verificationEmailsSent: 1,
        lastVerificationSent: new Date(),
        createdAt: serverTimestamp(),
      });

      await firebaseSignOut(auth);
      
      Alert.alert(
        'Verification Email Sent!', 
        `Check your inbox at ${email} and click the verification link. After verifying, you can log in.`
      );
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        throw new Error('This email is already registered. Please log in instead.');
      } else if (error.code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters.');
      } else if (error.code === 'auth/invalid-email') {
        throw new Error('Invalid email address.');
      } else {
        throw new Error(error.message);
      }
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const adminEmail = ADMIN_EMAIL.toLowerCase();
      const inputEmail = email.toLowerCase();

      // Admin direct login (no verification needed)
      if (inputEmail === adminEmail && password === ADMIN_PASSWORD) {
        await signInWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD);
        setIsAdmin(true);
        return;
      }

      // Regular user login
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      if (!userCredential.user.emailVerified) {
        await firebaseSignOut(auth);
        throw new Error('EMAIL_NOT_VERIFIED');
      }
      
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        emailVerified: true,
        lastLogin: serverTimestamp(),
      }, { merge: true });
      
      setIsAdmin(false);
    } catch (error: any) {
      if (error.message === 'EMAIL_NOT_VERIFIED') {
        throw error;
      } else if (error.code === 'auth/user-not-found') {
        throw new Error('No account found with this email. Please sign up first.');
      } else if (error.code === 'auth/wrong-password') {
        throw new Error('Incorrect password.');
      } else {
        throw new Error(error.message);
      }
    }
  };

  const signInWithGoogle = async () => {
    await promptAsync();
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setIsAdmin(false);
  };

  const resendVerification = async () => {
    try {
      if (!auth.currentUser) {
        throw new Error('Please log in first to resend verification email.');
      }

      if (auth.currentUser.emailVerified) {
        Alert.alert('Already Verified', 'Your email is already verified. You can log in now.');
        return;
      }

      // Get user document
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      const userData = userDoc.data();
      
      const emailsSent = userData?.verificationEmailsSent || 0;
      const lastSent = userData?.lastVerificationSent?.toDate();
      
      // Check 24-hour limit
      if (lastSent) {
        const hoursSinceLastEmail = (new Date().getTime() - lastSent.getTime()) / (1000 * 60 * 60);
        
        if (hoursSinceLastEmail < 24 && emailsSent >= 5) {
          throw new Error('Maximum 5 verification emails allowed per 24 hours. Please try again later.');
        }
        
        // Reset counter if 24 hours passed
        if (hoursSinceLastEmail >= 24) {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            verificationEmailsSent: 1,
            lastVerificationSent: new Date(),
          });
        } else {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            verificationEmailsSent: emailsSent + 1,
            lastVerificationSent: new Date(),
          });
        }
      }

      await sendEmailVerification(auth.currentUser);
      Alert.alert('Success', `Verification email sent! (${emailsSent + 1}/5 today)`);
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const deleteAccount = async () => {
    if (!user) return;

    try {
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

      await deleteUserPhotos(user.uid);
      await deleteDoc(doc(db, 'users', user.uid));
      await deleteUser(user);

      Alert.alert('Account Deleted', 'Your account and all data have been permanently deleted.');
    } catch (error: any) {
      throw new Error(error.message);
    }
  };

  return (
    <AuthContext.Provider value={{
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
    }}>
      {children}
    </AuthContext.Provider>
  );
};