import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Send,
  Square,
  Video,
  X,
} from "lucide-react";
import { dataService } from "../services/dataService";
import type { AppUser, ChatMessage, ChatThread } from "../types";

interface ChatsViewProps {
  currentUser: AppUser;
  activeThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
}

function formatThreadTime(epochMs: number): string {
  if (!epochMs) return "";
  const date = new Date(epochMs);
  const diffDays = Math.floor((Date.now() - epochMs) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], { day: "2-digit", month: "short" });
}

export const ChatsView: React.FC<ChatsViewProps> = ({
  currentUser,
  activeThreadId,
  onSelectThread,
}) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingStartRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return dataService.subscribeUserChats(
      currentUser.uid,
      (list) => setThreads(list),
      (msg) => setError(msg),
    );
  }, [currentUser.uid]);

  useEffect(() => {
    if (!activeThreadId) {
      setMessages([]);
      return;
    }
    return dataService.subscribeMessages(
      activeThreadId,
      (list) => setMessages(list),
      (msg) => setError(msg),
    );
  }, [activeThreadId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeThreadId]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  const getOtherName = (thread: ChatThread) => {
    const otherId = thread.participants.find((p) => p !== currentUser.uid);
    if (!otherId) return "User";
    return thread.participantNames?.[otherId] || "Community Member";
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !inputText.trim() || sending) return;
    const text = inputText.trim();
    setInputText("");
    setSending(true);
    setError("");
    try {
      await dataService.sendChatMessage({
        chatId: activeThreadId,
        sender: currentUser,
        text,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleMediaPick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mediaType: "image" | "video",
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeThreadId) return;
    setSending(true);
    setError("");
    try {
      await dataService.sendChatMessage({
        chatId: activeThreadId,
        sender: currentUser,
        mediaFile: file,
        mediaType,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to upload media.");
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (!activeThreadId) return;
    setError("");

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordingStartRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const duration = Date.now() - recordingStartRef.current;
        if (blob.size > 0 && activeThreadId) {
          setSending(true);
          try {
            await dataService.sendChatMessage({
              chatId: activeThreadId,
              sender: currentUser,
              mediaFile: blob,
              mediaType: "audio",
              audioDuration: duration,
            });
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to send voice note.");
          } finally {
            setSending(false);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError("Microphone permission denied or unavailable.");
    }
  };

  return (
    <div className="h-full md:h-auto flex flex-col md:space-y-4">
      <div className="hidden md:block">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Messages
        </h1>
        <p className="mt-1 text-sm text-[#7E8A99]">
          Coordinate item pickups and verify ownership details directly.
        </p>
      </div>

      {error && (
        <div className="mx-4 md:mx-0 mt-2 md:mt-0 rounded-xl border border-[#FF4444]/60 bg-[#FF4444]/10 p-3 text-sm text-[#FFB4B4] shrink-0">
          {error}
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 md:gap-5 md:h-[calc(100vh-12rem)] md:min-h-[540px] md:max-h-[760px]">
        {/* Thread List */}
        <div
          className={`lg:col-span-4 md:rounded-2xl md:bg-[#242936] md:border border-white/10 overflow-hidden flex flex-col h-full ${
            activeThreadId ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="hidden md:block px-4 py-3.5 border-b border-white/10 text-xs font-semibold uppercase tracking-wider text-[#7E8A99]">
            Conversations ({threads.length})
          </div>

          {threads.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <MessageSquare className="w-10 h-10 text-[#7E8A99]" />
              <p className="mt-3 text-sm font-semibold text-white">
                No conversations yet
              </p>
              <p className="mt-1 text-xs text-[#7E8A99]">
                Open any listing and select Chat with Owner to begin.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 divide-y divide-white/10 overflow-y-auto overscroll-contain">
              {threads.map((thread) => {
                const otherName = getOtherName(thread);
                const selected = thread.id === activeThreadId;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => onSelectThread(thread.id)}
                    className={`w-full min-h-[72px] text-left px-4 py-3.5 flex items-center gap-3 transition-colors active:bg-white/10 ${
                      selected ? "bg-[#1E90FF]/15" : "hover:bg-white/5"
                    }`}
                  >
                    <div className="w-12 h-12 rounded-full bg-[#1E90FF] text-white font-bold flex items-center justify-center shrink-0">
                      {otherName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {otherName}
                        </span>
                        <span className="text-xs text-[#7E8A99] tabular-nums shrink-0">
                          {formatThreadTime(thread.updatedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#1E90FF] truncate mt-0.5">
                        {thread.itemTitle}
                      </p>
                      {thread.lastMessage && (
                        <p className="text-xs text-[#9AA5B4] truncate mt-0.5">
                          {thread.lastMessage}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7E8A99] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Conversation */}
        <div
          className={`lg:col-span-8 md:rounded-2xl bg-[#242936] md:border border-white/10 overflow-hidden flex flex-col h-full ${
            activeThreadId ? "flex" : "hidden lg:flex"
          }`}
        >
          {activeThread ? (
            <>
              <div className="shrink-0 px-3 md:px-4 h-14 md:h-16 bg-[#242936] md:bg-[#2D3340] border-b border-white/10 flex items-center gap-2.5 pt-safe">
                <button
                  type="button"
                  onClick={() => onSelectThread(null)}
                  aria-label="Back to conversations"
                  className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white hover:bg-white/10 active:scale-95"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 rounded-full bg-[#1E90FF] text-white text-sm font-bold flex items-center justify-center shrink-0">
                  {getOtherName(activeThread).charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {getOtherName(activeThread)}
                  </p>
                  <p className="text-xs text-[#9AA5B4] truncate">
                    Re: {activeThread.itemTitle}
                  </p>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#1A1D26]">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-[#7E8A99]">
                    <p className="text-sm">No messages yet. Say hello!</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.senderId === currentUser.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 ${
                          isMe
                            ? "ml-auto bg-[#1E90FF] text-white rounded-br-sm"
                            : "mr-auto bg-[#2D3340] text-white rounded-bl-sm"
                        }`}
                      >
                        {!isMe && (
                          <span className="text-[11px] font-semibold text-slate-300 mb-1">
                            {msg.senderName}
                          </span>
                        )}
                        {msg.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(msg.imageUrl!)}
                            className="block rounded-lg overflow-hidden"
                          >
                            <img
                              src={msg.imageUrl}
                              alt="Chat attachment"
                              className="max-w-[240px] max-h-[240px] object-cover rounded-lg"
                            />
                          </button>
                        )}
                        {msg.videoUrl && (
                          <video
                            src={msg.videoUrl}
                            controls
                            className="max-w-[260px] rounded-lg"
                          />
                        )}
                        {msg.audioUrl && (
                          <audio src={msg.audioUrl} controls className="max-w-[240px]" />
                        )}
                        {msg.text && (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                        )}
                        <span className="mt-1 text-[10px] opacity-70 self-end tabular-nums">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSendText}
                className="shrink-0 p-2.5 md:p-3 pb-safe bg-[#242936] md:bg-[#2D3340] border-t border-white/10 flex items-center gap-1.5 md:gap-2"
              >
                <label
                  title="Send photo"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#1E90FF] hover:bg-white/5 cursor-pointer shrink-0"
                >
                  <ImageIcon className="w-5 h-5" />
                  <input
                    type="file"
                    accept="image/*"
                    disabled={sending || isRecording}
                    onChange={(e) => handleMediaPick(e, "image")}
                    className="hidden"
                  />
                </label>

                <label
                  title="Send video"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#1E90FF] hover:bg-white/5 cursor-pointer shrink-0"
                >
                  <Video className="w-5 h-5" />
                  <input
                    type="file"
                    accept="video/*"
                    disabled={sending || isRecording}
                    onChange={(e) => handleMediaPick(e, "video")}
                    className="hidden"
                  />
                </label>

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isRecording}
                  placeholder={isRecording ? "Recording voice note..." : "Message..."}
                  maxLength={500}
                  className="flex-1 min-w-0 min-h-[44px] rounded-full md:rounded-xl bg-[#1A1D26] border border-white/10 px-4 py-2 text-sm text-white placeholder-[#7E8A99] focus:outline-none focus:border-[#1E90FF]"
                />

                {inputText.trim() ? (
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send message"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full md:rounded-xl bg-[#1E90FF] hover:bg-[#187CE0] text-white shrink-0 disabled:opacity-60 active:scale-95"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={toggleVoiceRecording}
                    disabled={sending}
                    aria-label={isRecording ? "Stop and send voice note" : "Record voice note"}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full md:rounded-xl text-white shrink-0 transition-colors active:scale-95 ${
                      isRecording
                        ? "bg-[#FF4444] hover:bg-[#E03535]"
                        : "bg-[#1E90FF] hover:bg-[#187CE0]"
                    }`}
                  >
                    {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#7E8A99]">
              <MessageSquare className="w-10 h-10 mb-3" />
              <p className="text-sm font-medium text-white">Select a conversation</p>
              <p className="mt-1 text-xs">
                Choose a thread on the left to view messages and media.
              </p>
            </div>
          )}
        </div>
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/10 text-white"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={previewImage}
            alt="Full preview"
            className="max-h-[88vh] max-w-[92vw] object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
};
