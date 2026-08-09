import { buildChatId, getChatPreview } from "../utils/chat";

describe("chat basics", () => {
  it("builds stable chat id regardless of participant order", () => {
    const a = buildChatId("u1", "u2", "item-1");
    const b = buildChatId("u2", "u1", "item-1");
    expect(a).toBe(b);
  });

  it("returns preview text fallback labels", () => {
    expect(getChatPreview({ imageUrl: "https://img" })).toBe("📷 Photo");
    expect(getChatPreview({ videoUrl: "https://vid" })).toBe("🎥 Video");
    expect(getChatPreview({ audioUrl: "https://aud" })).toBe("🎤 Voice note");
    expect(getChatPreview({ text: " hello " })).toBe("hello");
  });
});
