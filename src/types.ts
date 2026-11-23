export type ItemType = "lost" | "found";

export interface AppUser {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface ReportItem {
  id: string;
  type: ItemType;
  userId: string;
  userEmail: string;
  userName?: string;
  title: string; // itemName for lost, itemDescription for found
  description?: string;
  location: string; // location for lost, locationFound for found
  date: string; // dateLost or dateFound (DD-MM-YYYY)
  contactPhone: string;
  imageUrls: string[];
  status: "active" | "resolved";
  createdAt: number; // epoch ms
}

export interface ChatThread {
  id: string;
  itemId: string;
  itemTitle: string;
  participants: string[];
  participantNames: Record<string, string>;
  lastMessage?: string;
  updatedAt: number; // epoch ms
}

export interface ChatMessage {
  id: string;
  text?: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  audioDuration?: number;
  senderId: string;
  senderName: string;
  createdAt: number; // epoch ms
}

export interface AdminUserRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  photoURL: string | null;
  totalPosts: number;
}
