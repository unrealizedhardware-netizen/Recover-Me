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
  return (
    <VideoView
      player={player}
      style={[
        styles.chatVideo,
        { width: Math.min(width * 0.6, 320), height: Math.min(width * 0.4, 220) },
      ]}
      allowsFullscreen
      allowsPictureInPicture={false}
      contentFit="cover"
    />
  );
}

// ─── Audio message bubble ────────────────────────────────────────────────────
function AudioMessage({
  url,
  duration,
  width,
}: {
  url: string;
  duration?: number;
  width: number;
}) {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration || 0);

  useEffect(() => {
    return () => {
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
            if (status.isLoaded) {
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
      showAlert("Audio Error", error?.message || "Could not play audio.");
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
    <TouchableOpacity
      style={[styles.audioRow, { minWidth: Math.min(width * 0.45, 220) }]}
      onPress={togglePlay}
    >
      <Ionicons
        name={playing ? "pause-circle" : "play-circle"}
        size={36}
        color="#FFFFFF"
      />
      <View style={styles.audioInfo}>
        <View style={styles.audioTrack}>
          <View style={[styles.audioProgress, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.audioDuration}>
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
          <TouchableOpacity onPress={() => setPreviewImage(item.imageUrl!)}>
            <Image
              source={{ uri: item.imageUrl }}
              style={[styles.chatImage, { width: imageSize, height: imageSize }]}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ) : item.videoUrl ? (
          <VideoMessage url={item.videoUrl} width={width} />
        ) : item.audioUrl ? (
          <AudioMessage url={item.audioUrl} duration={item.audioDuration} width={width} />
        ) : (
          <Text style={styles.messageText}>{item.text}</Text>
        )}

        <Text style={styles.messageTime}>{formatTime(item.createdAt)}</Text>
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
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (user.uid === ownerId) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>This is your own post.</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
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
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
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
          <ActivityIndicator size="large" color="#1E90FF" />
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
              <Ionicons name="chatbubbles-outline" size={48} color="#7E8A99" />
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
          <TouchableOpacity onPress={cancelRecording}>
            <Ionicons name="close-circle" size={24} color="#FF4444" />
          </TouchableOpacity>
        </View>
      )}

      {/* Input Row */}
      <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {/* Photo */}
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={pickAndSendPhoto}
          disabled={sending || isRecording}
        >
          <Ionicons name="image-outline" size={24} color="#1E90FF" />
        </TouchableOpacity>

        {/* Video */}
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={pickAndSendVideo}
          disabled={sending || isRecording}
        >
          <Ionicons name="videocam-outline" size={24} color="#1E90FF" />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type a message..."
          placeholderTextColor="#7E8A99"
          multiline
          maxLength={500}
          editable={!isRecording}
        />

        {/* Mic / Send */}
        {inputText.trim() ? (
          <TouchableOpacity
            style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
            onPress={sendTextMessage}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="send" size={20} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.sendBtn, isRecording && styles.sendBtnRecording]}
            onPress={isRecording ? stopAndSendRecording : startRecording}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons
                name={isRecording ? "send" : "mic-outline"}
                size={20}
                color="#FFFFFF"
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
          <TouchableOpacity
            style={[styles.previewClose, { top: Math.max(insets.top, 16) + 8 }]}
            onPress={() => setPreviewImage(null)}
          >
            <Ionicons name="close" size={32} color="#FFFFFF" />
          </TouchableOpacity>
          {previewImage && (
            <Image
              source={{ uri: previewImage }}
              style={[styles.previewImage, { width }]}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1A1D26" },
  centered: {
    flex: 1,
    backgroundColor: "#1A1D26",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  headerBack: { padding: 4 },
  headerInfo: { flex: 1 },
  headerName: { color: "#FFFFFF", fontSize: 16, fontWeight: "bold" },
  headerSub: { color: "#7E8A99", fontSize: 12, marginTop: 2 },
  messagesList: { padding: 16, gap: 8 },
  messageBubble: {
    maxWidth: "75%",
    borderRadius: 16,
    padding: 10,
    marginVertical: 4,
  },
  myBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#1E90FF",
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#2D3340",
    borderBottomLeftRadius: 4,
  },
  senderName: {
    color: "#A0AEC0",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },
  messageText: { color: "#FFFFFF", fontSize: 15, lineHeight: 20 },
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
    backgroundColor: "#FFFFFF",
    borderRadius: 2,
  },
  audioDuration: { color: "rgba(255,255,255,0.7)", fontSize: 11 },
  messageTime: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 10,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  emptyContainer: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { color: "#7E8A99", fontSize: 15 },
  recordingBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2D3340",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FF4444",
  },
  recordingText: { flex: 1, color: "#FFFFFF", fontSize: 14 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 10,
    backgroundColor: "#2D3340",
    gap: 6,
  },
  iconBtn: {
    width: 40,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  input: {
    flex: 1,
    backgroundColor: "#1A1D26",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: "#FFFFFF",
    fontSize: 15,
    maxHeight: 120,
  },
  sendBtn: {
    backgroundColor: "#1E90FF",
    borderRadius: 22,
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: { backgroundColor: "#3A4255" },
  sendBtnRecording: { backgroundColor: "#FF4444" },
  errorText: { color: "#7E8A99", fontSize: 16, textAlign: "center" },
  backBtn: {
    marginTop: 16,
    backgroundColor: "#1E90FF",
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  backBtnText: { color: "#FFFFFF", fontWeight: "600" },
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
