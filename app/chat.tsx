import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Audio } from "expo-av";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../contexts/AuthContext";
import { db } from "../constants/firebase";
import { uploadToCloudflare } from "../constants/cloudflare";
import { showAlert } from "../utils/dialog";
import { buildChatId, getChatPreview } from "../utils/chat";
import { colors, fonts, radii } from "../constants/theme";

interface Message {
  id: string;
  text?: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  audioDuration?: number;
  senderId: string;
  senderName: string;
  createdAt: any;
}

function getParamString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
}

// ─── Video message bubble ────────────────────────────────────────────────────
function VideoMessage({ url, width }: { url: string; width: number }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const statusSub = player.addListener("statusChange", ({ status, error: playerError }) => {
      if (status === "error") {
        setError(playerError?.message || "Video playback error");
      } else if (status === "readyToPlay") {
        setError(null);
      }
    });
    const playingSub = player.addListener("playingChange", ({ isPlaying: playing }) => {
      setIsPlaying(playing);
    });

    return () => {
      statusSub.remove();
      playingSub.remove();
      player.release?.();
    };
  }, [player, url]);

  const widthStyle = {
    width: Math.min(width * 0.6, 320),
    height: Math.min(width * 0.4, 220),
  };

  if (error) {
    return (
      <View style={[styles.chatVideo, widthStyle]}>
        <Text style={styles.chatVideoError}>{error}</Text>
        <Text
          style={{ marginTop: 8, fontSize: 12, color: colors.neutral }}
          onPress={() => {
            setError(null);
            player.replaceAsync(url).catch(() => {});
          }}
        >
          Tap to retry
        </Text>
      </View>
    );
  }

  return (
    <VideoView
      player={player}
      style={[styles.chatVideo, widthStyle]}
      allowsFullscreen
      allowsPictureInPicture={false}
      contentFit="cover"
      nativeControls
    />
  );
}

// ─── Audio message bubble ────────────────────────────────────────────────────
function AudioMessage({
  url,
  duration,
  width,
  mine,
}: {
  url: string;
  duration?: number;
  width: number;
  mine?: boolean;
}) {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration || 0);
  const [isMounted, setIsMounted] = useState(true);

  // Set up audio mode once on mount
  useEffect(() => {
    ;(async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
      } catch (e) {
        console.warn("Audio mode setup failed:", e);
      }
    })();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      setIsMounted(false);
      sound?.unloadAsync().catch(() => {});
    };
  }, [sound]);

  const togglePlay = async () => {
    try {
      if (!sound) {
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: url },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded && isMounted) {
              setPosition(status.positionMillis || 0);
              setTotalDuration(status.durationMillis || duration || 0);
              if (status.didJustFinish) {
                setPlaying(false);
                setPosition(0);
              }
            }
          },
        );
        setSound(newSound);
        setPlaying(true);
      } else if (playing) {
        await sound.pauseAsync();
        setPlaying(false);
      } else {
        await sound.playAsync();
        setPlaying(true);
      }
    } catch (error: any) {
      if (isMounted) {
        showAlert("Audio Error", error?.message || "Could not play audio.");
      }
    }
  };

  const formatDuration = (ms: number) => {
    const secs = Math.floor(ms / 1000);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const progress = totalDuration > 0 ? Math.min(1, position / totalDuration) : 0;

  return (
    <TouchableOpacity accessibilityRole="button"
      accessibilityLabel={playing ? "Pause voice message" : "Play voice message"}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[styles.audioRow, { minWidth: Math.min(width * 0.45, 220) }]}
      onPress={togglePlay}
    >
      <Ionicons
        name={playing ? "pause-circle" : "play-circle"}
        size={36}
        color={mine ? colors.onPrimary : colors.secondary}
      />
      <View style={styles.audioInfo}>
        <View style={[styles.audioTrack, !mine && { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.audioProgress,
              { width: `${progress * 100}%` },
              !mine && { backgroundColor: colors.secondary },
            ]}
          />
        </View>
        <Text style={[styles.audioDuration, !mine && { color: colors.neutral }]}>
          {formatDuration(playing ? position : totalDuration)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

// ─── Main Chat Screen ────────────────────────────────────────────────────────
export default function ChatScreen() {
  const params = useLocalSearchParams<{
    itemId?: string | string[];
    itemTitle?: string | string[];
    ownerId?: string | string[];
    ownerName?: string | string[];
  }>();

  const itemId = getParamString(params.itemId);
  const itemTitle = getParamString(params.itemTitle) || "Listing";
  const ownerId = getParamString(params.ownerId);
  const ownerName = getParamString(params.ownerName) || "Owner";

  const { user } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Voice recording state
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const recordingStartTime = useRef<number>(0);

  const flatListRef = useRef<FlatList>(null);
  const chatId = user && ownerId && itemId ? buildChatId(user.uid, ownerId, itemId) : "";

  useEffect(() => {
    if (!user || !ownerId || !itemId || !chatId) {
      setLoading(false);
      return;
    }

    const sortedParticipants = [user.uid, ownerId].sort();
    const chatRef = doc(db, "chats", chatId);
    setDoc(
      chatRef,
      {
        itemId,
        itemTitle,
        participants: sortedParticipants,
        participantNames: {
          [user.uid]: user.displayName || user.email || "User",
          [ownerId]: ownerName,
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ).catch((err) => {
      console.error("Failed to initialize chat metadata:", err);
    });

    const q = query(
      collection(db, "chats", chatId, "messages"),
      orderBy("createdAt", "asc"),
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setMessages(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Message[],
        );
        setLoading(false);
      },
      (error) => {
        console.error("Chat messages snapshot error:", error);
        setLoading(false);
        showAlert("Error", "Could not load chat messages.");
      },
    );
    return unsubscribe;
  }, [chatId, itemId, itemTitle, ownerId, ownerName, user]);

  // ── Send text ──────────────────────────────────────────────────────────────
  const sendTextMessage = async () => {
    if (!inputText.trim() || !user || !chatId || sending) return;
    const text = inputText.trim();
    setInputText("");
    setSending(true);
    try {
      await addDoc(collection(db, "chats", chatId, "messages"), {
        text,
        senderId: user.uid,
        senderName: user.displayName || user.email || "User",
        createdAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, "chats", chatId),
        {
          lastMessage: getChatPreview({ text }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (e: any) {
      showAlert("Send Failed", e?.message || "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  // ── Send photo ─────────────────────────────────────────────────────────────
  const pickAndSendPhoto = async () => {
    if (!user || !chatId) return;
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission Required", "Please allow access to your photo library.");
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    setSending(true);
    try {
      const imageUrl = await uploadToCloudflare(
        result.assets[0].uri,
        "chat_photos",
        user.uid,
      );
      await addDoc(collection(db, "chats", chatId, "messages"), {
        imageUrl,
        senderId: user.uid,
        senderName: user.displayName || user.email || "User",
        createdAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, "chats", chatId),
        {
          lastMessage: getChatPreview({ imageUrl }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (e: any) {
      showAlert("Upload Failed", e?.message || "Could not upload photo.");
    } finally {
      setSending(false);
    }
  };

  // ── Send video ─────────────────────────────────────────────────────────────
  const pickAndSendVideo = async () => {
    if (!user || !chatId) return;
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission Required", "Please allow access to your photo library.");
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsEditing: false,
      videoMaxDuration: 60,
      quality: 0.6,
    });
    if (result.canceled || !result.assets[0]) return;
    setSending(true);
    try {
      const videoUrl = await uploadToCloudflare(
        result.assets[0].uri,
        "chat_videos",
        user.uid,
      );
      await addDoc(collection(db, "chats", chatId, "messages"), {
        videoUrl,
        senderId: user.uid,
        senderName: user.displayName || user.email || "User",
        createdAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, "chats", chatId),
        {
          lastMessage: getChatPreview({ videoUrl }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (e: any) {
      showAlert("Upload Failed", e?.message || "Could not upload video.");
    } finally {
      setSending(false);
    }
  };

  // ── Voice recording ────────────────────────────────────────────────────────
  const startRecording = async () => {
    if (Platform.OS === "web") {
      showAlert(
        "Voice Notes",
        "Voice recording in Expo Web is limited across browsers. Use the web app or native Android/iOS app to record voice notes.",
      );
      return;
    }

    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        showAlert("Permission Required", "Please allow microphone access.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(newRecording);
      setIsRecording(true);
      recordingStartTime.current = Date.now();
    } catch (e: any) {
      showAlert("Error", "Could not start recording: " + (e?.message || "Unknown error"));
    }
  };

  const stopAndSendRecording = async () => {
    if (!recording || !user || !chatId) return;
    setIsRecording(false);
    setSending(true);
    try {
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recording.getURI();
      const durationMs = Date.now() - recordingStartTime.current;
      setRecording(null);

      if (!uri) throw new Error("No recording URI");

      const audioUrl = await uploadToCloudflare(uri, "chat_audio", user.uid);
      await addDoc(collection(db, "chats", chatId, "messages"), {
        audioUrl,
        audioDuration: durationMs,
        senderId: user.uid,
        senderName: user.displayName || user.email || "User",
        createdAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, "chats", chatId),
        {
          lastMessage: getChatPreview({ audioUrl }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (e: any) {
      showAlert("Upload Failed", e?.message || "Could not upload voice note.");
    } finally {
      setSending(false);
    }
  };

  const cancelRecording = async () => {
    if (!recording) return;
    setIsRecording(false);
    try {
      await recording.stopAndUnloadAsync();
    } catch {}
    setRecording(null);
  };

  // ── Helpers ────────────────────────────────────────────────────────────────
  const formatTime = (timestamp: any) => {
    if (!timestamp?.toDate) return "";
    return timestamp.toDate().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const imageSize = Math.min(width * 0.55, 280);

  const renderMessage = ({ item }: { item: Message }) => {
    const isMe = item.senderId === user?.uid;
    return (
      <View
        style={[
          styles.messageBubble,
          isMe ? styles.myBubble : styles.theirBubble,
        ]}
      >
        {!isMe && <Text style={styles.senderName}>{item.senderName}</Text>}

        {item.imageUrl ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="View photo" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => setPreviewImage(item.imageUrl!)}>
            <Image
              source={{ uri: item.imageUrl }}
              style={[styles.chatImage, { width: imageSize, height: imageSize }]}
              resizeMode="cover"
              onError={(e) => {
                console.warn("Image load error:", e);
              }}
            />
          </TouchableOpacity>
        ) : item.videoUrl ? (
          <VideoMessage url={item.videoUrl} width={width} />
        ) : item.audioUrl ? (
          <AudioMessage url={item.audioUrl} duration={item.audioDuration} width={width} mine={isMe} />
        ) : (
          <Text style={[styles.messageText, isMe && { color: colors.onPrimary }]}>
            {item.text}
          </Text>
        )}

        <Text style={[styles.messageTime, isMe && { color: "rgba(255,255,255,0.7)" }]}>
          {formatTime(item.createdAt)}
        </Text>
      </View>
    );
  };

  if (!user) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Please log in to chat.</Text>
      </View>
    );
  }

  if (!itemId || !ownerId) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Chat details are missing.</Text>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (user.uid === ownerId) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>This is your own post.</Text>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => router.back()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurface} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerName} numberOfLines={1}>
            {ownerName}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            Re: {itemTitle}
          </Text>
        </View>
      </View>

      {/* Messages */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.secondary} />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={48} color={colors.neutral} />
              <Text style={styles.emptyText}>No messages yet. Say hello!</Text>
            </View>
          }
        />
      )}

      {/* Recording indicator */}
      {isRecording && (
        <View style={styles.recordingBar}>
          <View style={styles.recordingDot} />
          <Text style={styles.recordingText}>Recording... tap mic to send</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove attachment" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={cancelRecording}>
            <Ionicons name="close-circle" size={24} color={colors.error} />
          </TouchableOpacity>
        </View>
      )}

      {/* Input Row */}
      <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {/* Photo */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Attach photo" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.iconBtn}
          onPress={pickAndSendPhoto}
          disabled={sending || isRecording}
        >
          <Ionicons name="image-outline" size={24} color={colors.secondary} />
        </TouchableOpacity>

        {/* Video */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Attach video" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.iconBtn}
          onPress={pickAndSendVideo}
          disabled={sending || isRecording}
        >
          <Ionicons name="videocam-outline" size={24} color={colors.secondary} />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type a message..."
          accessibilityLabel="Type a message..."
          placeholderTextColor={colors.outline}
          multiline
          maxLength={500}
          editable={!isRecording}
        />

        {/* Mic / Send */}
        {inputText.trim() ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Send message" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
            onPress={sendTextMessage}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Ionicons name="send" size={20} color={colors.onPrimary} />
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={isRecording ? "Send voice message" : "Record voice message"} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.sendBtn, isRecording && styles.sendBtnRecording]}
            onPress={isRecording ? stopAndSendRecording : startRecording}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Ionicons
                name={isRecording ? "send" : "mic-outline"}
                size={20}
                color={colors.onPrimary}
              />
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Full-screen image preview */}
      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <View style={styles.previewContainer}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close preview" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.previewClose, { top: Math.max(insets.top, 16) + 8 }]}
            onPress={() => setPreviewImage(null)}
          >
            <Ionicons name="close" size={32} color={colors.onPrimary} />
          </TouchableOpacity>
          {previewImage && (
            <Image
              source={{ uri: previewImage }}
              style={[styles.previewImage, { width }]}
              resizeMode="contain"
              onError={(e) => {
                console.warn("Image load error:", e);
              }}
            />
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  headerBack: { padding: 4 },
  headerInfo: { flex: 1 },
  headerName: { color: colors.onSurface, fontFamily: fonts.bold, fontSize: 16, },
  headerSub: { color: colors.neutral, fontFamily: fonts.regular, fontSize: 12, marginTop: 2 },
  messagesList: { padding: 16, gap: 8 },
  messageBubble: {
    maxWidth: "75%",
    borderRadius: 16,
    padding: 10,
    marginVertical: 4,
  },
  myBubble: {
    alignSelf: "flex-end",
    backgroundColor: colors.primaryContainer,
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
  },
  senderName: {
    color: colors.neutral,
    fontSize: 11,
    fontFamily: fonts.semibold,
    marginBottom: 4,
  },
  messageText: { color: colors.onSurface, fontFamily: fonts.regular, fontSize: 15, lineHeight: 20 },
  chatImage: {
    borderRadius: 10,
  },
  chatVideo: {
    borderRadius: 10,
  },
  audioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  audioInfo: { flex: 1, gap: 4 },
  audioTrack: {
    height: 4,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 2,
    overflow: "hidden",
  },
  audioProgress: {
    height: 4,
    backgroundColor: colors.onPrimary,
    borderRadius: 2,
  },
  audioDuration: { color: "rgba(255,255,255,0.7)", fontFamily: fonts.regular, fontSize: 11 },
  messageTime: {
    color: colors.neutral,
    fontSize: 10,
    fontFamily: fonts.regular,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  emptyContainer: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { color: colors.neutral, fontFamily: fonts.regular, fontSize: 15 },
  recordingBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.error,
  },
  recordingText: { flex: 1, color: colors.onSurface, fontFamily: fonts.regular, fontSize: 14 },
  inputRow: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    borderRadius: radii.md,
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 10,
    backgroundColor: colors.inputFill,
    gap: 6,
  },
  iconBtn: {
    width: 40,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  input: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    flex: 1,
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: colors.onSurface,
    fontSize: 15,
    fontFamily: fonts.regular,
    maxHeight: 120,
  },
  sendBtn: {
    backgroundColor: colors.primary,
    borderRadius: 22,
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: { backgroundColor: colors.outlineVariant },
  sendBtnRecording: { backgroundColor: colors.error },
  errorText: { color: colors.neutral, fontFamily: fonts.regular, fontSize: 16, textAlign: "center" },
  backBtn: {
    minHeight: 48,
    marginTop: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: radii.md,
  },
  backBtnText: { color: colors.onPrimary, fontWeight: "600" },
  previewContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  previewClose: {
    position: "absolute",
    right: 20,
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
    padding: 8,
  },
  previewImage: { height: "80%" },
});
