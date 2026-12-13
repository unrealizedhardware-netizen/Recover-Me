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

const MAX_UPLOAD_BYTES: Record<UploadFolder, number> = {
  // These max sizes apply when using signed URLs (EXPO_PUBLIC_UPLOAD_SIGNER_URL configured).
  // When using data URL fallback (no signer), these limits are stricter:
  // - chat_photos: ~260KB (base64-encoded from ~350KB raw)
  // - chat_videos: ~430KB (base64-encoded from ~570KB raw)
  // - chat_audio: ~330KB (base64-encoded from ~440KB raw)
  // Users with EXPO_PUBLIC_UPLOAD_SIGNER_URL configured can upload larger files.
  lost_items: 2_000_000,
  found_items: 2_000_000,
  profile_photos: 1_000_000,
  chat_photos: 2_000_000,
  chat_videos: 15_000_000,
  chat_audio: 5_000_000,
};

function tooLargeMessage(folder: UploadFolder): string {
  const mb = MAX_UPLOAD_BYTES[folder] / 1_000_000;
  if (folder === "chat_videos") return `This video is too large. Videos can be up to ${mb} MB.`;
  if (folder === "chat_audio") return `This voice message is too large. Keep it under ${mb} MB.`;
  return `This photo is too large. Photos can be up to ${mb} MB.`;
}

// Uses XMLHttpRequest so the app can show real upload progress.
function putWithProgress(
  url: string,
  body: Blob,
  headers: Record<string, string>,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed with status ${xhr.status}`));
    xhr.onerror = () =>
      reject(new Error("Network error while uploading. Check your connection and try again."));
    xhr.send(body as any);
  });
}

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

// On native, fetch(file://...) blobs often arrive with an empty or generic
// MIME type, producing data URLs like `data:application/octet-stream;base64,...`
// that video/audio players refuse to play. Rewrite those with the real type.
function normalizeDataUrlMime(dataUrl: string, mimeType: string): string {
  const comma = dataUrl.indexOf(",");
  if (comma === -1) return dataUrl;
  const meta = dataUrl.slice(0, comma);
  if (!meta.includes(";base64")) return dataUrl;
  const current = meta.slice("data:".length).split(";")[0];
  if (current && current !== "application/octet-stream") return dataUrl;
  return `data:${mimeType};base64,${dataUrl.slice(comma + 1)}`;
}

async function readUriAsDataUrl(
  uri: string,
  maxChars: number,
  mimeType: string,
  folder: UploadFolder,
): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  // Fail fast with a friendly message instead of reading an oversized file
  // into memory and then rejecting it after base64 encoding.
  if (blob.size > 0 && Math.ceil((blob.size * 4) / 3) > maxChars) {
    throw new Error(tooLargeMessage(folder));
  }
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read media file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
  const dataUrl = normalizeDataUrlMime(rawDataUrl, mimeType);
  if (dataUrl.length > maxChars) {
    throw new Error(tooLargeMessage(folder));
  }
  return dataUrl;
}

export async function uploadToCloudflare(
  uri: string,
  folder: UploadFolder,
  userId: string,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const url = await uploadInner(uri, folder, userId, onProgress);
  onProgress?.(1);
  return url;
}

async function uploadInner(
  uri: string,
  folder: UploadFolder,
  userId: string,
  onProgress?: (fraction: number) => void,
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

    let sourceUri = uri;
    if (isImage && Platform.OS !== "web") {
      const small = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1200 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
      );
      sourceUri = small.uri;
    }
    const fileRes = await fetch(sourceUri);
    const blob = await fileRes.blob();
    if (blob.size > MAX_UPLOAD_BYTES[folder]) {
      throw new Error(tooLargeMessage(folder));
    }

    const signRes = await fetch(`${SIGNER_BASE_URL}/sign-upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ folder, userId, contentType, size: blob.size }),
    });

    const payload = await signRes.json().catch(() => ({}));
    if (!signRes.ok || !payload.uploadUrl || !payload.publicUrl) {
      throw new Error(payload?.message || "Failed to get signed upload URL.");
    }

    await putWithProgress(
      payload.uploadUrl,
      blob,
      { "Content-Type": contentType, ...(payload.headers || {}) },
      onProgress,
    );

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
    return readUriAsDataUrl(uri, 430000, "video/mp4", folder);
  }
  return readUriAsDataUrl(uri, 330000, "audio/mp4", folder);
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
    await fetch(`${SIGNER_BASE_URL}/delete-user-photos`, {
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

export async function adminDeleteUser(userId: string): Promise<void> {
  if (!SIGNER_BASE_URL || !auth?.currentUser || !userId) {
    return;
  }
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(`${SIGNER_BASE_URL}/admin/delete-user`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error(payload?.message || "Could not delete the user account.");
  }
}
