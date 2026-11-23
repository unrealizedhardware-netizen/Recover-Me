import type {
  AdminUserRecord,
  AppUser,
  ChatMessage,
  ChatThread,
  ReportItem,
} from "../types";

interface StoredUser extends AppUser {
  password: string;
}

interface LocalDatabase {
  users: StoredUser[];
  currentUserId: string | null;
  items: ReportItem[];
  chats: ChatThread[];
  messages: Record<string, ChatMessage[]>;
}

const STORAGE_KEY = "recover_me_local_db_v1";

function makeItemArt(
  label: string,
  accent: string,
  subtitle: string,
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#252B37"/>
        <stop offset="100%" stop-color="#1A1D26"/>
      </linearGradient>
    </defs>
    <rect width="600" height="400" fill="url(#bg)"/>
    <circle cx="300" cy="170" r="78" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-opacity="0.45" stroke-width="2"/>
    <text x="300" y="182" text-anchor="middle" fill="#FFFFFF" font-family="system-ui,sans-serif" font-size="34" font-weight="700">${label}</text>
    <text x="300" y="290" text-anchor="middle" fill="#7E8A99" font-family="system-ui,sans-serif" font-size="18" font-weight="500">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const now = Date.now();
const hour = 3600 * 1000;

const INITIAL_DB: LocalDatabase = {
  currentUserId: null,
  users: [
    {
      uid: "user-demo-1",
      email: "demo@recoverme.com",
      password: "Password123",
      firstName: "Amina",
      lastName: "Tariq",
      displayName: "Amina Tariq",
      photoURL: null,
      emailVerified: true,
      isAdmin: false,
    },
    {
      uid: "user-demo-2",
      email: "sara.khan@example.com",
      password: "Password123",
      firstName: "Sara",
      lastName: "Khan",
      displayName: "Sara Khan",
      photoURL: null,
      emailVerified: true,
      isAdmin: false,
    },
    {
      uid: "user-demo-3",
      email: "omar.ali@example.com",
      password: "Password123",
      firstName: "Omar",
      lastName: "Ali",
      displayName: "Omar Ali",
      photoURL: null,
      emailVerified: true,
      isAdmin: false,
    },
    {
      uid: "admin-1",
      email: "admin@recoverme.com",
      password: "Admin@123456",
      firstName: "Admin",
      lastName: "User",
      displayName: "Admin",
      photoURL: null,
      emailVerified: true,
      isAdmin: true,
    },
  ],
  items: [
    {
      id: "lost-1",
      type: "lost",
      userId: "user-demo-2",
      userEmail: "sara.khan@example.com",
      userName: "Sara Khan",
      title: "iPhone 14 Pro (Space Black)",
      description:
        "Black silicone MagSafe case with a small scratch near the top camera bezel. Lock screen shows a mountain wallpaper.",
      location: "Main Library, 2nd Floor Study Hall",
      date: "21-11-2026",
      contactPhone: "0300-4582910",
      imageUrls: [
        makeItemArt("iPhone 14 Pro", "#FF6B35", "Space Black · MagSafe Case"),
        makeItemArt("Back View", "#1E90FF", "Triple Camera · Scratch on Bezel"),
      ],
      status: "active",
      createdAt: now - 2 * hour,
    },
    {
      id: "found-1",
      type: "found",
      userId: "user-demo-3",
      userEmail: "omar.ali@example.com",
      userName: "Omar Ali",
      title: "Brown Leather Wallet & Student ID",
      description:
        "Found a slim brown bifold leather wallet near the south cafeteria entrance. Handed into security desk copy kept.",
      location: "Student Center Cafeteria",
      date: "22-11-2026",
      contactPhone: "0321-8841209",
      imageUrls: [
        makeItemArt("Leather Wallet", "#22C55E", "Found at Cafeteria"),
        makeItemArt("Card Slot Detail", "#1E90FF", "ID Inside — Verify to Claim"),
      ],
      status: "active",
      createdAt: now - 5 * hour,
    },
    {
      id: "lost-2",
      type: "lost",
      userId: "user-demo-1",
      userEmail: "demo@recoverme.com",
      userName: "Amina Tariq",
      title: "Apple AirPods Pro (2nd Gen)",
      description:
        "White charging case inside a navy rubber sleeve with a silver carabiner clip.",
      location: "Central Park Jogging Track",
      date: "20-11-2026",
      contactPhone: "0333-9120451",
      imageUrls: [
        makeItemArt("AirPods Pro", "#FF6B35", "Navy Sleeve + Carabiner"),
        makeItemArt("Case Inside", "#1E90FF", "Lost near Track Gate 3"),
      ],
      status: "active",
      createdAt: now - 14 * hour,
    },
    {
      id: "found-2",
      type: "found",
      userId: "user-demo-2",
      userEmail: "sara.khan@example.com",
      userName: "Sara Khan",
      title: "Honda Car Keys with Blue Tag",
      description:
        "Key fob with two brass house keys and a woven blue lanyard.",
      location: "Block B Parking Lot",
      date: "22-11-2026",
      contactPhone: "0300-4582910",
      imageUrls: [
        makeItemArt("Car Keys", "#22C55E", "Honda Fob · Blue Tag"),
        makeItemArt("Keyring", "#1E90FF", "Found near Parking Pillar 4"),
      ],
      status: "active",
      createdAt: now - 26 * hour,
    },
  ],
  chats: [
    {
      id: "found-1_user-demo-1_user-demo-3",
      itemId: "found-1",
      itemTitle: "Brown Leather Wallet & Student ID",
      participants: ["user-demo-1", "user-demo-3"],
      participantNames: {
        "user-demo-1": "Amina Tariq",
        "user-demo-3": "Omar Ali",
      },
      lastMessage: "Yes, I dropped it by the coffee counter this morning!",
      updatedAt: now - 1800 * 1000,
    },
  ],
  messages: {
    "found-1_user-demo-1_user-demo-3": [
      {
        id: "msg-1",
        text: "Hi Omar, I think that wallet might belong to my classmate. Does it have a blue metro card inside?",
        senderId: "user-demo-1",
        senderName: "Amina Tariq",
        createdAt: now - 3600 * 1000,
      },
      {
        id: "msg-2",
        text: "Yes! It has a blue metro card and a library pass. Feel free to come by the security desk or call me.",
        senderId: "user-demo-3",
        senderName: "Omar Ali",
        createdAt: now - 2400 * 1000,
      },
      {
        id: "msg-3",
        text: "Yes, I dropped it by the coffee counter this morning!",
        senderId: "user-demo-1",
        senderName: "Amina Tariq",
        createdAt: now - 1800 * 1000,
      },
    ],
  },
};

const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      listeners.forEach((cb) => cb());
    }
  });
}

function readDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
      return structuredClone(INITIAL_DB);
    }
    return JSON.parse(raw) as LocalDatabase;
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

function writeDb(next: LocalDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors in restricted contexts
  }
  listeners.forEach((cb) => cb());
}

export function subscribeLocalDb(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function toPublicUser(u: StoredUser): AppUser {
  return {
    uid: u.uid,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    displayName: u.displayName,
    photoURL: u.photoURL,
    emailVerified: u.emailVerified,
    isAdmin: u.isAdmin,
  };
}

export const localStore = {
  getCurrentUser(): AppUser | null {
    const db = readDb();
    if (!db.currentUserId) return null;
    const found = db.users.find((u) => u.uid === db.currentUserId);
    return found ? toPublicUser(found) : null;
  },

  signIn(email: string, password: string): AppUser {
    const db = readDb();
    const normalized = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) {
      throw new Error("No account found with this email. Please sign up first.");
    }
    if (user.password !== password) {
      throw new Error("Incorrect password.");
    }
    db.currentUserId = user.uid;
    writeDb(db);
    return toPublicUser(user);
  },

  signUp(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ): AppUser {
    const db = readDb();
    const normalized = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error("This email is already registered. Please log in instead.");
    }
    const newUser: StoredUser = {
      uid: `user-${Date.now()}`,
      email: normalized,
      password,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      displayName: `${firstName.trim()} ${lastName.trim()}`,
      photoURL: null,
      emailVerified: true,
      isAdmin: false,
    };
    db.users.push(newUser);
    db.currentUserId = newUser.uid;
    writeDb(db);
    return toPublicUser(newUser);
  },

  quickDemoSignIn(asAdmin: boolean): AppUser {
    const db = readDb();
    const target = asAdmin
      ? db.users.find((u) => u.isAdmin)
      : db.users.find((u) => !u.isAdmin);
    if (!target) {
      throw new Error("Demo account unavailable.");
    }
    db.currentUserId = target.uid;
    writeDb(db);
    return toPublicUser(target);
  },

  signOut(): void {
    const db = readDb();
    db.currentUserId = null;
    writeDb(db);
  },

  updateProfilePhoto(uid: string, photoURL: string): AppUser | null {
    const db = readDb();
    const user = db.users.find((u) => u.uid === uid);
    if (!user) return null;
    user.photoURL = photoURL;
    writeDb(db);
    return toPublicUser(user);
  },

  deleteAccount(uid: string): void {
    const db = readDb();
    db.items = db.items.filter((i) => i.userId !== uid);
    db.users = db.users.filter((u) => u.uid !== uid);
    if (db.currentUserId === uid) db.currentUserId = null;
    writeDb(db);
  },

  getActiveItems(type?: "lost" | "found"): ReportItem[] {
    const db = readDb();
    return db.items
      .filter((i) => i.status === "active" && (!type || i.type === type))
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  getUserItems(uid: string): ReportItem[] {
    const db = readDb();
    return db.items
      .filter((i) => i.userId === uid)
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  getItemById(id: string): ReportItem | null {
    const db = readDb();
    return db.items.find((i) => i.id === id) || null;
  },

  getUserById(uid: string): AppUser | null {
    const db = readDb();
    const u = db.users.find((user) => user.uid === uid);
    return u ? toPublicUser(u) : null;
  },

  addItem(item: Omit<ReportItem, "id" | "createdAt" | "status">): ReportItem {
    const db = readDb();
    const created: ReportItem = {
      ...item,
      id: `${item.type}-${Date.now()}`,
      status: "active",
      createdAt: Date.now(),
    };
    db.items.unshift(created);
    writeDb(db);
    return created;
  },

  deleteItem(id: string): void {
    const db = readDb();
    db.items = db.items.filter((i) => i.id !== id);
    writeDb(db);
  },

  getUserChats(uid: string): ChatThread[] {
    const db = readDb();
    return db.chats
      .filter((c) => c.participants.includes(uid))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },

  ensureChatThread(params: {
    chatId: string;
    itemId: string;
    itemTitle: string;
    currentUser: AppUser;
    ownerId: string;
    ownerName: string;
  }): ChatThread {
    const db = readDb();
    let thread = db.chats.find((c) => c.id === params.chatId);
    if (!thread) {
      thread = {
        id: params.chatId,
        itemId: params.itemId,
        itemTitle: params.itemTitle,
        participants: [params.currentUser.uid, params.ownerId],
        participantNames: {
          [params.currentUser.uid]:
            params.currentUser.displayName || params.currentUser.email,
          [params.ownerId]: params.ownerName || "Owner",
        },
        updatedAt: Date.now(),
      };
      db.chats.unshift(thread);
      writeDb(db);
    }
    return thread;
  },

  getMessages(chatId: string): ChatMessage[] {
    const db = readDb();
    return (db.messages[chatId] || []).sort((a, b) => a.createdAt - b.createdAt);
  },

  addMessage(
    chatId: string,
    message: Omit<ChatMessage, "id" | "createdAt">,
    previewText: string,
  ): ChatMessage {
    const db = readDb();
    const msg: ChatMessage = {
      ...message,
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    if (!db.messages[chatId]) {
      db.messages[chatId] = [];
    }
    db.messages[chatId].push(msg);
    const thread = db.chats.find((c) => c.id === chatId);
    if (thread) {
      thread.lastMessage = previewText;
      thread.updatedAt = msg.createdAt;
    }
    writeDb(db);
    return msg;
  },

  getAdminUsers(): AdminUserRecord[] {
    const db = readDb();
    return db.users
      .filter((u) => !u.isAdmin)
      .map((u) => ({
        id: u.uid,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        photoURL: u.photoURL,
        totalPosts: db.items.filter((i) => i.userId === u.uid).length,
      }));
  },

  resetPassword(email: string): void {
    const db = readDb();
    const normalized = email.trim().toLowerCase();
    const exists = db.users.some((u) => u.email.toLowerCase() === normalized);
    if (!exists) {
      throw new Error("No account found with this email. Please sign up first.");
    }
  },
};
