export function buildChatId(
  currentUserId: string,
  ownerId: string,
  itemId: string,
): string {
  return [currentUserId, ownerId, itemId].sort().join("_");
}

export function getChatPreview(payload: {
  text?: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
}): string {
  if (payload.text?.trim()) return payload.text.trim();
  if (payload.imageUrl) return "📷 Photo";
  if (payload.videoUrl) return "🎥 Video";
  if (payload.audioUrl) return "🎤 Voice note";
  return "";
}
