import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Unsubscribe,
} from "firebase/firestore";
import { buildChatId, getChatPreview } from "../../utils/chat";
import type {
  AdminUserRecord,
  AppUser,
  ChatMessage,
  ChatThread,
  ItemType,
  ReportItem,
} from "../types";
import { ADMIN_EMAIL, auth, db, isFirebaseConfigured } from "./firebase";
import { localStore, subscribeLocalDb } from "./localStore";
import { deleteRemoteMedia, uploadMediaFile } from "./storage";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid ?? null,
      email: auth?.currentUser?.email ?? null,
      emailVerified: auth?.currentUser?.emailVerified ?? null,
      isAnonymous: auth?.currentUser?.isAnonymous ?? null,
      tenantId: auth?.currentUser?.tenantId ?? null,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function toFriendlyListenerError(error: unknown, path: string): string {
  try {
    handleFirestoreError(error, OperationType.GET, path);
  } catch {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: string }).code || "")
        : "";
    if (code === "permission-denied") {
      return "You do not have permission to view this data.";
    }
    if (code === "unavailable") {
      return "Service temporarily unavailable. Please try again.";
    }
    return "Could not sync live updates. Please refresh.";
  }
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === "number") return val;
  if (
    typeof val === "object" &&
    val !== null &&
    "toMillis" in val &&
    typeof (val as { toMillis: () => number }).toMillis === "function"
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapFirebaseUser(u: User, extra?: Partial<AppUser>): AppUser {
  const email = (u.email || "").toLowerCase();
  const displayName =
    u.displayName || extra?.displayName || email.split("@")[0] || "User";
  const parts = displayName.trim().split(/\s+/);
  return {
    uid: u.uid,
    email: u.email || "",
    firstName: extra?.firstName || parts[0] || "User",
    lastName: extra?.lastName ?? parts.slice(1).join(" "),
    displayName,
    photoURL: extra?.photoURL ?? u.photoURL ?? null,
    emailVerified: u.emailVerified,
    isAdmin: email === ADMIN_EMAIL,
  };
}

async function commitDeletesInChunks(
  refs: DocumentReference[],
  path: string,
): Promise<void> {
  if (!db || refs.length === 0) return;
  const chunkSize = 400;
  for (let i = 0; i < refs.length; i += chunkSize) {
    const batch = writeBatch(db);
    refs.slice(i, i + chunkSize).forEach((ref) => batch.delete(ref));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }
}

let pendingUnverifiedUser: User | null = null;

export const dataService = {
  isRemoteMode: isFirebaseConfigured,

  subscribeAuth(callback: (user: AppUser | null) => void): () => void {
    if (!isFirebaseConfigured || !auth || !db) {
      callback(localStore.getCurrentUser());
      return subscribeLocalDb(() => {
        callback(localStore.getCurrentUser());
      });
    }

    const firestore = db;
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        callback(null);
        return;
      }
      const email = (fbUser.email || "").toLowerCase();
      const isAdmin = email === ADMIN_EMAIL;
      const isGoogle = fbUser.providerData[0]?.providerId === "google.com";

      if (!isAdmin && !isGoogle && !fbUser.emailVerified) {
        callback(null);
        return;
      }

      try {
        const snap = await getDoc(doc(firestore, "users", fbUser.uid));
        const profile = snap.exists()
          ? (snap.data() as Partial<AppUser>)
          : undefined;
        callback(mapFirebaseUser(fbUser, profile));
      } catch (err) {
        console.warn("Profile sync fallback:", err);
        callback(mapFirebaseUser(fbUser));
      }
    });
  },

  async signInWithGoogle(): Promise<AppUser> {
    if (!isFirebaseConfigured || !auth || !db) {
      return localStore.quickDemoSignIn(false);
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      const cred = await signInWithPopup(auth, provider);
      const userRef = doc(db, "users", cred.user.uid);
      const displayName =
        cred.user.displayName || cred.user.email?.split("@")[0] || "User";
      const parts = displayName.trim().split(/\s+/);
      const firstName = parts[0] || "User";
      const lastName = parts.slice(1).join(" ");

      let existingSnap;
      try {
        existingSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${cred.user.uid}`);
      }

      if (!existingSnap.exists()) {
        try {
          await setDoc(userRef, {
            email: (cred.user.email || "").toLowerCase(),
            firstName,
            lastName,
            displayName,
            photoURL: cred.user.photoURL || null,
            emailVerified: true,
            verificationEmailsSent: 0,
            lastVerificationSent: null,
            passwordResetEmailsSent: 0,
            lastPasswordResetSent: null,
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `users/${cred.user.uid}`,
          );
        }
      } else {
        try {
          await updateDoc(userRef, {
            emailVerified: true,
            lastLogin: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `users/${cred.user.uid}`,
          );
        }
      }

      const freshSnap = await getDoc(userRef);
      return mapFirebaseUser(
        cred.user,
        freshSnap.exists() ? (freshSnap.data() as Partial<AppUser>) : undefined,
      );
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (err.code === "auth/popup-closed-by-user") {
        throw new Error("Google sign-in was cancelled.");
      }
      if (err.code === "auth/popup-blocked") {
        throw new Error("Pop-up blocked by your browser. Please allow pop-ups and try again.");
      }
      throw new Error(err.message || "Unable to sign in with Google.");
    }
  },

  async signIn(email: string, password: string): Promise<AppUser> {
    if (!isFirebaseConfigured || !auth || !db) {
      return localStore.signIn(email, password);
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const userEmail = (cred.user.email || "").toLowerCase();
      const isAdmin = userEmail === ADMIN_EMAIL;

      if (!isAdmin && !cred.user.emailVerified) {
        pendingUnverifiedUser = cred.user;
        await firebaseSignOut(auth);
        throw new Error("EMAIL_NOT_VERIFIED");
      }

      const userRef = doc(db, "users", cred.user.uid);
      let existingSnap;
      try {
        existingSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${cred.user.uid}`);
      }

      if (!existingSnap.exists()) {
        const displayName =
          cred.user.displayName || userEmail.split("@")[0] || "User";
        const parts = displayName.trim().split(/\s+/);
        try {
          await setDoc(userRef, {
            email: userEmail,
            firstName: parts[0] || "User",
            lastName: parts.slice(1).join(" "),
            displayName,
            photoURL: cred.user.photoURL || null,
            emailVerified: cred.user.emailVerified || isAdmin,
            verificationEmailsSent: 0,
            lastVerificationSent: null,
            passwordResetEmailsSent: 0,
            lastPasswordResetSent: null,
            createdAt: serverTimestamp(),
            lastLogin: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `users/${cred.user.uid}`,
          );
        }
      } else {
        try {
          await updateDoc(userRef, {
            emailVerified: cred.user.emailVerified || isAdmin,
            lastLogin: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `users/${cred.user.uid}`,
          );
        }
      }

      const snap = await getDoc(userRef);
      return mapFirebaseUser(
        cred.user,
        snap.exists() ? (snap.data() as Partial<AppUser>) : undefined,
      );
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (err.message === "EMAIL_NOT_VERIFIED") {
        throw error;
      }
      if (
        err.code === "auth/user-not-found" ||
        err.code === "auth/invalid-credential"
      ) {
        throw new Error("Invalid email or password.");
      }
      if (err.code === "auth/wrong-password") {
        throw new Error("Incorrect password.");
      }
      throw new Error(err.message || "Unable to log in.");
    }
  },

  async signUp(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ): Promise<{ verificationSent: boolean; message: string }> {
    if (!isFirebaseConfigured || !auth || !db) {
      localStore.signUp(email, password, firstName, lastName);
      return {
        verificationSent: false,
        message: "Account created and signed in.",
      };
    }

    try {
      const cleanEmail = email.trim().toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await updateProfile(cred.user, { displayName });
      await sendEmailVerification(cred.user);

      try {
        await setDoc(doc(db, "users", cred.user.uid), {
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
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${cred.user.uid}`);
      }

      await firebaseSignOut(auth);
      return {
        verificationSent: true,
        message: `Verification email sent to ${email.trim()}. Please verify your email before logging in.`,
      };
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (err.code === "auth/email-already-in-use") {
        throw new Error("This email is already registered. Please log in instead.");
      }
      if (err.code === "auth/weak-password") {
        throw new Error("Password is too weak. Use at least 8 characters.");
      }
      if (err.code === "auth/invalid-email") {
        throw new Error("Invalid email address.");
      }
      throw new Error(err.message || "Unable to create account.");
    }
  },

  quickDemoSignIn(asAdmin: boolean): AppUser {
    return localStore.quickDemoSignIn(asAdmin);
  },

  async resendVerification(): Promise<string> {
    if (!isFirebaseConfigured || !auth) {
      return "Account is already verified in local mode.";
    }
    const target = auth.currentUser ?? pendingUnverifiedUser;
    if (!target) {
      throw new Error(
        "Please try logging in first so we can resend the verification email.",
      );
    }
    await sendEmailVerification(target);
    return `Verification email sent to ${target.email}.`;
  },

  async resetPassword(email: string): Promise<void> {
    if (!isFirebaseConfigured || !auth) {
      localStore.resetPassword(email);
      return;
    }
    await sendPasswordResetEmail(auth, email.trim());
  },

  async signOut(): Promise<void> {
    if (!isFirebaseConfigured || !auth) {
      localStore.signOut();
      return;
    }
    await firebaseSignOut(auth);
  },

  async updateProfilePhoto(user: AppUser, file: File): Promise<string> {
    const newUrl = await uploadMediaFile(file, "profile_photos", user.uid);
    if (!isFirebaseConfigured || !auth || !db) {
      localStore.updateProfilePhoto(user.uid, newUrl);
      if (user.photoURL) {
        await deleteRemoteMedia(user.photoURL);
      }
      return newUrl;
    }

    try {
      await updateDoc(doc(db, "users", user.uid), { photoURL: newUrl });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }

    if (auth.currentUser) {
      await updateProfile(auth.currentUser, { photoURL: newUrl });
    }
    if (user.photoURL) {
      await deleteRemoteMedia(user.photoURL);
    }
    return newUrl;
  },

  async deleteAccount(user: AppUser, passwordForReauth?: string): Promise<void> {
    if (!isFirebaseConfigured || !auth || !db) {
      localStore.deleteAccount(user.uid);
      return;
    }

    const fbUser = auth.currentUser;
    if (!fbUser) {
      throw new Error("You must be signed in to delete your account.");
    }

    const providerId = fbUser.providerData[0]?.providerId || "password";

    if (passwordForReauth && fbUser.email) {
      const cred = EmailAuthProvider.credential(fbUser.email, passwordForReauth);
      await reauthenticateWithCredential(fbUser, cred);
    } else {
      const lastSignInMs = fbUser.metadata.lastSignInTime
        ? new Date(fbUser.metadata.lastSignInTime).getTime()
        : 0;
      const isStaleSession = Date.now() - lastSignInMs > 4 * 60 * 1000;

      if (isStaleSession) {
        if (providerId === "google.com") {
          await reauthenticateWithPopup(fbUser, new GoogleAuthProvider());
        } else {
          throw new Error("REAUTH_REQUIRED");
        }
      }
    }

    let lostSnap;
    let foundSnap;
    let chatsSnap;
    try {
      [lostSnap, foundSnap, chatsSnap] = await Promise.all([
        getDocs(query(collection(db, "lostItems"), where("userId", "==", user.uid))),
        getDocs(query(collection(db, "foundItems"), where("userId", "==", user.uid))),
        getDocs(
          query(
            collection(db, "chats"),
            where("participants", "array-contains", user.uid),
          ),
        ),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `users/${user.uid}`);
    }

    const mediaToDelete: string[] = [];
    if (user.photoURL) mediaToDelete.push(user.photoURL);

    const messageRefs: DocumentReference[] = [];
    for (const chatDoc of chatsSnap.docs) {
      try {
        const msgsSnap = await getDocs(
          collection(db, "chats", chatDoc.id, "messages"),
        );
        msgsSnap.docs.forEach((m) => messageRefs.push(m.ref));
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `chats/${chatDoc.id}/messages`,
        );
      }
    }

    await commitDeletesInChunks(messageRefs, "chats/messages");

    const topLevelRefs: DocumentReference[] = [];
    lostSnap.docs.forEach((d) => {
      const urls = d.data().imageUrls;
      if (Array.isArray(urls)) mediaToDelete.push(...urls);
      topLevelRefs.push(d.ref);
    });
    foundSnap.docs.forEach((d) => {
      const urls = d.data().imageUrls;
      if (Array.isArray(urls)) mediaToDelete.push(...urls);
      topLevelRefs.push(d.ref);
    });
    chatsSnap.docs.forEach((d) => topLevelRefs.push(d.ref));
    topLevelRefs.push(doc(db, "users", user.uid));

    await commitDeletesInChunks(topLevelRefs, `users/${user.uid}`);

    await Promise.all(mediaToDelete.map((url) => deleteRemoteMedia(url)));

    try {
      await deleteUser(fbUser);
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (err.code === "auth/requires-recent-login") {
        throw new Error(
          "Your account data was removed, but Firebase requires a fresh sign-in to remove your login credentials. Please sign in once more and retry.",
        );
      }
      throw new Error(err.message || "Could not finish deleting auth account.");
    }
  },

  subscribeActiveItems(
    callback: (items: ReportItem[]) => void,
    onError?: (msg: string) => void,
  ): () => void {
    if (!isFirebaseConfigured || !db) {
      callback(localStore.getActiveItems());
      return subscribeLocalDb(() => {
        callback(localStore.getActiveItems());
      });
    }

    const firestore = db;
    let lostList: ReportItem[] = [];
    let foundList: ReportItem[] = [];

    const emit = () => {
      const merged = [...lostList, ...foundList].sort(
        (a, b) => b.createdAt - a.createdAt,
      );
      callback(merged);
    };

    const unsubLost: Unsubscribe = onSnapshot(
      query(
        collection(firestore, "lostItems"),
        where("status", "==", "active"),
        orderBy("createdAt", "desc"),
      ),
      (snap) => {
        lostList = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            type: "lost",
            userId: data.userId || "",
            userEmail: data.userEmail || "",
            userName: data.userName,
            title: data.itemName || "Untitled",
            description: data.description || "",
            location: data.location || "Unknown",
            date: data.dateLost || "",
            contactPhone: data.contactPhone || "",
            imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
            status: data.status || "active",
            createdAt: toMillis(data.createdAt),
          };
        });
        emit();
      },
      (err) => onError?.(toFriendlyListenerError(err, "lostItems")),
    );

    const unsubFound: Unsubscribe = onSnapshot(
      query(
        collection(firestore, "foundItems"),
        where("status", "==", "active"),
        orderBy("createdAt", "desc"),
      ),
      (snap) => {
        foundList = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            type: "found",
            userId: data.userId || "",
            userEmail: data.userEmail || "",
            userName: data.userName,
            title: data.itemDescription || "Untitled",
            description: data.description || data.itemDescription || "",
            location: data.locationFound || "Unknown",
            date: data.dateFound || "",
            contactPhone: data.contactPhone || "",
            imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
            status: data.status || "active",
            createdAt: toMillis(data.createdAt),
          };
        });
        emit();
      },
      (err) => onError?.(toFriendlyListenerError(err, "foundItems")),
    );

    return () => {
      unsubLost();
      unsubFound();
    };
  },

  async getPosterInfo(userId: string): Promise<{ name: string; email?: string }> {
    if (!isFirebaseConfigured || !db || !auth?.currentUser) {
      const u = localStore.getUserById(userId);
      return {
        name: u?.displayName || "Community Member",
        email: u?.email,
      };
    }

    const currentEmail = (auth.currentUser.email || "").toLowerCase();
    if (auth.currentUser.uid !== userId && currentEmail !== ADMIN_EMAIL) {
      return { name: "Community Member" };
    }

    try {
      const snap = await getDoc(doc(db, "users", userId));
      if (!snap.exists()) return { name: "Community Member" };
      const d = snap.data();
      const fullName =
        d.displayName ||
        [d.firstName, d.lastName].filter(Boolean).join(" ").trim();
      return {
        name: fullName || "Community Member",
        email: d.email,
      };
    } catch {
      return { name: "Community Member" };
    }
  },

  async createReport(params: {
    type: ItemType;
    user: AppUser;
    title: string;
    description: string;
    location: string;
    date: string;
    contactPhone: string;
    files: File[];
  }): Promise<void> {
    const folder = params.type === "lost" ? "lost_items" : "found_items";
    const imageUrls = await Promise.all(
      params.files.map((file) => uploadMediaFile(file, folder, params.user.uid)),
    );
    const resolvedDate =
      params.date ||
      new Date().toLocaleDateString("en-GB").replace(/\//g, "-");

    if (!isFirebaseConfigured || !db) {
      localStore.addItem({
        type: params.type,
        userId: params.user.uid,
        userEmail: params.user.email,
        userName: params.user.displayName,
        title: params.title.trim(),
        description: params.description.trim(),
        location: params.location.trim(),
        date: resolvedDate,
        contactPhone: params.contactPhone.trim(),
        imageUrls,
      });
      return;
    }

    if (params.type === "lost") {
      try {
        await addDoc(collection(db, "lostItems"), {
          userId: params.user.uid,
          userEmail: params.user.email,
          userName: params.user.displayName,
          itemName: params.title.trim(),
          description: params.description.trim(),
          location: params.location.trim(),
          dateLost: resolvedDate,
          contactPhone: params.contactPhone.trim(),
          imageUrls,
          status: "active",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "lostItems");
      }
    } else {
      try {
        await addDoc(collection(db, "foundItems"), {
          userId: params.user.uid,
          userEmail: params.user.email,
          userName: params.user.displayName,
          itemDescription: params.title.trim(),
          description: params.description.trim(),
          locationFound: params.location.trim(),
          dateFound: resolvedDate,
          contactPhone: params.contactPhone.trim(),
          imageUrls,
          status: "active",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "foundItems");
      }
    }
  },

  async deleteItem(item: ReportItem): Promise<void> {
    if (!isFirebaseConfigured || !db) {
      localStore.deleteItem(item.id);
      return;
    }
    const collectionName = item.type === "lost" ? "lostItems" : "foundItems";
    try {
      await deleteDoc(doc(db, collectionName, item.id));
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `${collectionName}/${item.id}`,
      );
    }
    await Promise.all(item.imageUrls.map((url) => deleteRemoteMedia(url)));
  },

  subscribeUserChats(
    userId: string,
    callback: (threads: ChatThread[]) => void,
    onError?: (msg: string) => void,
  ): () => void {
    if (!isFirebaseConfigured || !db) {
      callback(localStore.getUserChats(userId));
      return subscribeLocalDb(() => {
        callback(localStore.getUserChats(userId));
      });
    }

    return onSnapshot(
      query(
        collection(db, "chats"),
        where("participants", "array-contains", userId),
        orderBy("updatedAt", "desc"),
      ),
      (snap) => {
        const list: ChatThread[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            itemId: data.itemId || "",
            itemTitle: data.itemTitle || "Item",
            participants: Array.isArray(data.participants)
              ? data.participants
              : [],
            participantNames: data.participantNames || {},
            lastMessage: data.lastMessage,
            updatedAt: toMillis(data.updatedAt),
          };
        });
        callback(list);
      },
      (err) => onError?.(toFriendlyListenerError(err, "chats")),
    );
  },

  async ensureChatThread(params: {
    currentUser: AppUser;
    ownerId: string;
    ownerName: string;
    itemId: string;
    itemTitle: string;
  }): Promise<ChatThread> {
    const chatId = buildChatId(params.currentUser.uid, params.ownerId, params.itemId);
    const sortedParticipants = [params.currentUser.uid, params.ownerId].sort();
    const participantNames = {
      [params.currentUser.uid]:
        params.currentUser.displayName || params.currentUser.email,
      [params.ownerId]: params.ownerName || "Owner",
    };

    if (!isFirebaseConfigured || !db) {
      return localStore.ensureChatThread({
        chatId,
        itemId: params.itemId,
        itemTitle: params.itemTitle,
        currentUser: params.currentUser,
        ownerId: params.ownerId,
        ownerName: params.ownerName,
      });
    }

    const threadRef = doc(db, "chats", chatId);
    let existingSnap;
    try {
      existingSnap = await getDoc(threadRef);
    } catch {
      existingSnap = null;
    }

    if (existingSnap?.exists()) {
      try {
        await updateDoc(threadRef, {
          itemTitle: params.itemTitle,
          participantNames,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `chats/${chatId}`);
      }
    } else {
      try {
        await setDoc(threadRef, {
          itemId: params.itemId,
          itemTitle: params.itemTitle,
          participants: sortedParticipants,
          participantNames,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}`);
      }
    }

    return {
      id: chatId,
      itemId: params.itemId,
      itemTitle: params.itemTitle,
      participants: sortedParticipants,
      participantNames,
      updatedAt: Date.now(),
    };
  },

  subscribeMessages(
    chatId: string,
    callback: (messages: ChatMessage[]) => void,
    onError?: (msg: string) => void,
  ): () => void {
    if (!isFirebaseConfigured || !db) {
      callback(localStore.getMessages(chatId));
      return subscribeLocalDb(() => {
        callback(localStore.getMessages(chatId));
      });
    }

    return onSnapshot(
      query(
        collection(db, "chats", chatId, "messages"),
        orderBy("createdAt", "asc"),
      ),
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            text: data.text,
            imageUrl: data.imageUrl,
            videoUrl: data.videoUrl,
            audioUrl: data.audioUrl,
            audioDuration: data.audioDuration,
            senderId: data.senderId || "",
            senderName: data.senderName || "User",
            createdAt: toMillis(data.createdAt),
          };
        });
        callback(list);
      },
      (err) =>
        onError?.(toFriendlyListenerError(err, `chats/${chatId}/messages`)),
    );
  },

  async sendChatMessage(params: {
    chatId: string;
    sender: AppUser;
    text?: string;
    mediaFile?: File | Blob;
    mediaType?: "image" | "video" | "audio";
    audioDuration?: number;
  }): Promise<void> {
    let imageUrl: string | undefined;
    let videoUrl: string | undefined;
    let audioUrl: string | undefined;

    if (params.mediaFile && params.mediaType === "image") {
      imageUrl = await uploadMediaFile(
        params.mediaFile,
        "chat_photos",
        params.sender.uid,
      );
    } else if (params.mediaFile && params.mediaType === "video") {
      videoUrl = await uploadMediaFile(
        params.mediaFile,
        "chat_videos",
        params.sender.uid,
      );
    } else if (params.mediaFile && params.mediaType === "audio") {
      audioUrl = await uploadMediaFile(
        params.mediaFile,
        "chat_audio",
        params.sender.uid,
      );
    }

    const preview = getChatPreview({
      text: params.text,
      imageUrl,
      videoUrl,
      audioUrl,
    });
    if (!preview) return;

    const payload = {
      ...(params.text?.trim() ? { text: params.text.trim() } : {}),
      ...(imageUrl ? { imageUrl } : {}),
      ...(videoUrl ? { videoUrl } : {}),
      ...(audioUrl ? { audioUrl, audioDuration: params.audioDuration || 0 } : {}),
      senderId: params.sender.uid,
      senderName: params.sender.displayName || params.sender.email || "User",
    };

    if (!isFirebaseConfigured || !db) {
      localStore.addMessage(params.chatId, payload, preview);
      return;
    }

    try {
      await addDoc(collection(db, "chats", params.chatId, "messages"), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `chats/${params.chatId}/messages`,
      );
    }

    try {
      await updateDoc(doc(db, "chats", params.chatId), {
        lastMessage: preview,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${params.chatId}`);
    }
  },

  async getAdminUsers(): Promise<AdminUserRecord[]> {
    if (!isFirebaseConfigured || !db) {
      return localStore.getAdminUsers();
    }

    const firestore = db;
    let usersSnap;
    try {
      usersSnap = await getDocs(collection(firestore, "users"));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, "users");
    }

    const records: AdminUserRecord[] = [];
    for (const userDoc of usersSnap.docs) {
      const data = userDoc.data();
      if ((data.email || "").toLowerCase() === ADMIN_EMAIL) continue;

      const [lostSnap, foundSnap] = await Promise.all([
        getDocs(
          query(collection(firestore, "lostItems"), where("userId", "==", userDoc.id)),
        ),
        getDocs(
          query(collection(firestore, "foundItems"), where("userId", "==", userDoc.id)),
        ),
      ]);

      records.push({
        id: userDoc.id,
        email: data.email || "No email",
        firstName: data.firstName || "User",
        lastName: data.lastName || "",
        photoURL: data.photoURL || null,
        totalPosts: lostSnap.size + foundSnap.size,
      });
    }

    return records;
  },

  async adminDeleteUser(userId: string): Promise<void> {
    if (!isFirebaseConfigured || !db) {
      localStore.deleteAccount(userId);
      return;
    }

    let lostSnap;
    let foundSnap;
    let chatsSnap;
    try {
      [lostSnap, foundSnap, chatsSnap] = await Promise.all([
        getDocs(query(collection(db, "lostItems"), where("userId", "==", userId))),
        getDocs(query(collection(db, "foundItems"), where("userId", "==", userId))),
        getDocs(
          query(
            collection(db, "chats"),
            where("participants", "array-contains", userId),
          ),
        ),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `users/${userId}`);
    }

    const msgRefs: DocumentReference[] = [];
    for (const chatDoc of chatsSnap.docs) {
      const msgsSnap = await getDocs(collection(db, "chats", chatDoc.id, "messages"));
      msgsSnap.docs.forEach((m) => msgRefs.push(m.ref));
    }
    await commitDeletesInChunks(msgRefs, "chats/messages");

    const refs: DocumentReference[] = [
      ...lostSnap.docs.map((d) => d.ref),
      ...foundSnap.docs.map((d) => d.ref),
      ...chatsSnap.docs.map((d) => d.ref),
      doc(db, "users", userId),
    ];
    await commitDeletesInChunks(refs, `users/${userId}`);
  },
};
