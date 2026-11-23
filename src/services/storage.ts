import { auth } from "./firebase";

export type UploadFolder =
  | "lost_items"
  | "found_items"
  | "profile_photos"
  | "chat_photos"
  | "chat_videos"
  | "chat_audio";

const SIGNER_BASE_URL =
  import.meta.env.VITE_UPLOAD_SIGNER_URL?.replace(/\/$/, "") || "";

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const maxDim = 900;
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
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read media file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

export async function uploadMediaFile(
  file: File | Blob,
  folder: UploadFolder,
  userId: string,
): Promise<string> {
  if (SIGNER_BASE_URL && auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    const contentType = file.type || "application/octet-stream";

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

    const putRes = await fetch(payload.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        ...(payload.headers || {}),
      },
      body: file,
    });

    if (!putRes.ok) {
      throw new Error(`Upload failed with status ${putRes.status}`);
    }

    return payload.publicUrl as string;
  }

  if (file instanceof File && file.type.startsWith("image/")) {
    return compressImageToDataUrl(file);
  }
  return readBlobAsDataUrl(file);
}

export async function deleteRemoteMedia(url: string): Promise<void> {
  if (!SIGNER_BASE_URL || !auth?.currentUser || url.startsWith("data:")) {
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
