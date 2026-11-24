import * as ImageManipulator from "expo-image-manipulator";
import { Platform } from "react-native";
import { auth } from "./firebase";

export type UploadFolder =
  | "lost_items"
  | "found_items"
  | "profile_photos"
  | "chat_photos"
  | "chat_videos"
  | "chat_audio";

const SIGNER_BASE_URL = (process.env.EXPO_PUBLIC_UPLOAD_SIGNER_URL || "").replace(
  /\/$/,
  "",
);

async function compressWebImageUri(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image."));
    reader.onload = () => {
      if (typeof document === "undefined") {
        resolve(String(reader.result));
        return;
      }
      const img = new window.Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxDim = 720;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL("image/jpeg", 0.65);
        if (dataUrl.length > 260000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.48);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

async function readUriAsDataUrl(uri: string, maxChars: number): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read media file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
  if (dataUrl.length > maxChars) {
    throw new Error(
      "This media clip is too large for inline storage. Please record a shorter clip or configure an external upload signer.",
    );
  }
  return dataUrl;
}

export async function uploadToCloudflare(
  uri: string,
  folder: UploadFolder,
  userId: string,
): Promise<string> {
  if (!uri) {
    throw new Error("Missing file URI.");
  }

  if (SIGNER_BASE_URL && auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    const isImage =
      folder === "lost_items" ||
      folder === "found_items" ||
      folder === "profile_photos" ||
      folder === "chat_photos";
    const contentType =
      folder === "chat_videos"
        ? "video/mp4"
        : folder === "chat_audio"
          ? "audio/mp4"
          : isImage
            ? "image/jpeg"
            : "application/octet-stream";

    const signRes = await fetch(`${SIGNER_BASE_URL}/sign-upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ folder, userId, contentType }),
    });

    const payload = await signRes.json().catch(() => ({}));
    if (!signRes.ok || !payload.uploadUrl || !payload.publicUrl) {
      throw new Error(payload?.message || "Failed to get signed upload URL.");
    }

    const fileRes = await fetch(uri);
    const blob = await fileRes.blob();
    const putRes = await fetch(payload.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        ...(payload.headers || {}),
      },
      body: blob,
    });

    if (!putRes.ok) {
      throw new Error(`Upload failed with status ${putRes.status}`);
    }

    return payload.publicUrl as string;
  }

  const isImage =
    folder === "lost_items" ||
    folder === "found_items" ||
    folder === "profile_photos" ||
    folder === "chat_photos";

  if (isImage) {
    if (Platform.OS === "web") {
      return compressWebImageUri(uri);
    }

    const firstPass = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 720 } }],
      {
        compress: 0.62,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );

    if (firstPass.base64 && firstPass.base64.length <= 260000) {
      return `data:image/jpeg;base64,${firstPass.base64}`;
    }

    const secondPass = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 520 } }],
      {
        compress: 0.45,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );

    if (!secondPass.base64) {
      throw new Error("Could not process selected photo.");
    }

    return `data:image/jpeg;base64,${secondPass.base64}`;
  }

  if (folder === "chat_videos") {
    return readUriAsDataUrl(uri, 430000);
  }
  return readUriAsDataUrl(uri, 330000);
}

export async function deleteFromCloudflare(url: string): Promise<void> {
  if (!SIGNER_BASE_URL || !auth?.currentUser || !url || url.startsWith("data:")) {
    return;
  }
  try {
    const token = await auth.currentUser.getIdToken();
    await fetch(`${SIGNER_BASE_URL}/delete-object`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ url }),
    });
  } catch (err) {
    console.warn("Remote media delete skipped:", err);
  }
}

export async function deleteUserPhotos(userId: string): Promise<void> {
  if (!SIGNER_BASE_URL || !auth?.currentUser || !userId) {
    return;
  }
  try {
    const token = await auth.currentUser.getIdToken();
    await fetch(`${SIGNER_BASE_URL}/delete-user-prefix`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ userId }),
    });
  } catch (err) {
    console.warn("Remote user photo cleanup skipped:", err);
  }
}
