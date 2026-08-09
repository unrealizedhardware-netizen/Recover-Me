import { auth } from "./firebase";

type UploadFolder =
  | "lost_items"
  | "found_items"
  | "profile_photos"
  | "chat_photos"
  | "chat_videos"
  | "chat_audio";

const SIGNER_BASE_URL =
  process.env.EXPO_PUBLIC_UPLOAD_SIGNER_URL?.replace(/\/$/, "") || "";

type SignedUploadResponse = {
  uploadUrl: string;
  publicUrl: string;
  headers?: Record<string, string>;
};

async function fetchArrayBuffer(
  uri: string,
): Promise<{ arrayBuffer: ArrayBuffer; contentType: string | null }> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`Failed to fetch file: ${response.status}`);
  }

  return {
    arrayBuffer: await response.arrayBuffer(),
    contentType: response.headers.get("content-type"),
  };
}

function getContentTypeFromUri(uri: string): string {
  const normalized = uri.split("?")[0].toLowerCase();
  if (normalized.endsWith(".png")) return "image/png";
  if (normalized.endsWith(".webp")) return "image/webp";
  if (normalized.endsWith(".gif")) return "image/gif";
  if (normalized.endsWith(".bmp")) return "image/bmp";
  if (normalized.endsWith(".heic") || normalized.endsWith(".heif")) {
    return "image/heic";
  }
  if (normalized.endsWith(".mp4") || normalized.endsWith(".mov")) {
    return "video/mp4";
  }
  if (normalized.endsWith(".m4a")) return "audio/m4a";
  return "image/jpeg";
}

function assertSignerConfigured(): void {
  if (!SIGNER_BASE_URL) {
    throw new Error(
      "Missing EXPO_PUBLIC_UPLOAD_SIGNER_URL. Configure a backend signer endpoint.",
    );
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("You must be logged in before uploading files.");
  }

  const token = await currentUser.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonSafely(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

async function requestSignedUpload(
  folder: UploadFolder,
  userId: string,
  contentType: string,
): Promise<SignedUploadResponse> {
  assertSignerConfigured();
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${SIGNER_BASE_URL}/sign-upload`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
    },
    body: JSON.stringify({
      folder,
      userId,
      contentType,
    }),
  });

  const payload = await parseJsonSafely(response);
  if (!response.ok) {
    throw new Error(payload?.message || "Failed to get signed upload URL.");
  }

  if (!payload.uploadUrl || !payload.publicUrl) {
    throw new Error("Signer response is missing uploadUrl/publicUrl.");
  }

  return payload as SignedUploadResponse;
}

async function callSignerDelete(
  endpoint: string,
  body: Record<string, string>,
) {
  assertSignerConfigured();
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${SIGNER_BASE_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const payload = await parseJsonSafely(response);
    throw new Error(payload?.message || "Failed to delete remote object.");
  }
}

export async function uploadToCloudflare(
  uri: string,
  folder: UploadFolder,
  userId: string,
): Promise<string> {
  try {
    const { arrayBuffer, contentType: responseType } =
      await fetchArrayBuffer(uri);
    const contentType = responseType || getContentTypeFromUri(uri);
    const signedUpload = await requestSignedUpload(folder, userId, contentType);

    const response = await fetch(signedUpload.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        ...(signedUpload.headers || {}),
      },
      body: new Uint8Array(arrayBuffer),
    });

    if (!response.ok) {
      throw new Error(`Upload failed with status ${response.status}`);
    }

    return signedUpload.publicUrl;
  } catch (error: any) {
    throw new Error(`Failed to upload file: ${error.message}`);
  }
}

export async function deleteFromCloudflare(url: string): Promise<void> {
  try {
    await callSignerDelete("delete-object", { url });
  } catch (error: any) {
    console.error("Cloudflare delete error:", error.message);
  }
}

export async function deleteUserPhotos(userId: string): Promise<void> {
  try {
    await callSignerDelete("delete-user-photos", { userId });
  } catch (error: any) {
    console.error("Cloudflare cleanup error:", error.message);
  }
}
