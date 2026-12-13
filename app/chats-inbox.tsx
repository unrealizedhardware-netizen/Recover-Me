import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { db } from "../constants/firebase";
import { useAuth } from "../contexts/AuthContext";
import { colors, fonts } from "../constants/theme";

interface ChatPreview {
  id: string;
  itemId: string;
  itemTitle: string;
  participants: string[];
  participantNames: Record<string, string>;
  lastMessage?: string;
  updatedAt: any;
}

export default function ChatsInboxScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, "chats"),
      where("participants", "array-contains", user.uid),
      orderBy("updatedAt", "desc"),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data: ChatPreview[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as ChatPreview[];
        setChats(data);
        setLoading(false);
      },
      (error) => {
        console.error("Chats inbox listener error:", error);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [user]);

  const getOtherPersonName = (chat: ChatPreview) => {
    if (!user) return "Unknown";
    const otherId = chat.participants.find((p) => p !== user.uid);
    if (!otherId) return "Unknown";
    return chat.participantNames?.[otherId] || "User";
  };

  const formatTime = (timestamp: any) => {
    if (!timestamp?.toDate) return "";
    const date = timestamp.toDate();
    const now = new Date();
    const diffDays = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays === 0)
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return date.toLocaleDateString([], { weekday: "short" });
    return date.toLocaleDateString([], { day: "2-digit", month: "short" });
  };

  const openChat = (chat: ChatPreview) => {
    const otherId = chat.participants.find((p) => p !== user?.uid) || "";
    const otherName = getOtherPersonName(chat);
    router.push({
      pathname: "/chat",
      params: {
        itemId: chat.itemId,
        itemTitle: chat.itemTitle,
        ownerId: otherId,
        ownerName: otherName,
      },
    });
  };

  const renderChat = ({ item }: { item: ChatPreview }) => (
    <TouchableOpacity accessibilityRole="button" style={styles.chatRow} onPress={() => openChat(item)}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {getOtherPersonName(item).charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.chatInfo}>
        <View style={styles.chatTopRow}>
          <Text style={styles.chatName} numberOfLines={1}>
            {getOtherPersonName(item)}
          </Text>
          <Text style={styles.chatTime}>{formatTime(item.updatedAt)}</Text>
        </View>
        <Text style={styles.chatItemTitle} numberOfLines={1}>
          Report Name: {item.itemTitle}
        </Text>
        {item.lastMessage && (
          <Text style={styles.chatLastMessage} numberOfLines={1}>
            {item.lastMessage}
          </Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.neutral} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 12, 20) }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Chats</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.secondary} />
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          renderItem={renderChat}
          contentContainerStyle={chats.length === 0 && styles.centered}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={56} color={colors.neutral} />
              <Text style={styles.emptyText}>No conversations yet</Text>
              <Text style={styles.emptySubText}>
                {"When someone messages you about your post, it'll appear here."}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    color: colors.onSurface,
    fontSize: 18,
    fontFamily: fonts.bold,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryContainer,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: colors.onPrimary,
    fontSize: 20,
    fontFamily: fonts.bold,
  },
  chatInfo: {
    flex: 1,
    gap: 3,
  },
  chatTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chatName: {
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.semibold,
    flex: 1,
  },
  chatTime: {
    color: colors.neutral,
    fontSize: 12,
    fontFamily: fonts.regular,
  },
  chatItemTitle: {
    color: colors.secondary,
    fontSize: 12,
    fontFamily: fonts.regular,
  },
  chatLastMessage: {
    color: colors.neutral,
    fontSize: 13,
    fontFamily: fonts.regular,
  },
  emptyContainer: {
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyText: {
    color: colors.onSurface,
    fontSize: 18,
    fontFamily: fonts.bold,
  },
  emptySubText: {
    color: colors.neutral,
    fontSize: 14,
    fontFamily: fonts.regular,
    textAlign: "center",
    lineHeight: 20,
  },
});
