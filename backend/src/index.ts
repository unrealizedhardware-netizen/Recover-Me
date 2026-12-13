import {
    DeleteObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import "dotenv/config";
import express from "express";
import admin from "firebase-admin";

type UploadFolder =
  | "lost_items"
  | "found_items"
  | "profile_photos"
  | "chat_photos"
  | "chat_videos"
  | "chat_audio";

const ALLOWED_FOLDERS: UploadFolder[] = [
  "lost_items",
  "found_items",
  "profile_photos",
  "chat_photos",
  "chat_videos",
  "chat_audio",
];

const MAX_BYTES: Record<UploadFolder, number> = {
  lost_items: 2_000_000,
  found_items: 2_000_000,
  profile_photos: 1_000_000,
  chat_photos: 2_000_000,
  chat_videos: 15_000_000,
  chat_audio: 5_000_000,
};

const ALLOWED_TYPES: Record<UploadFolder, Record<string, string>> = {
  lost_items: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
  found_items: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
  profile_photos: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
  chat_photos: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
  chat_videos: { "video/mp4": "mp4" },
  chat_audio: { "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/aac": "aac" },
};

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const hits = new Map<string, number[]>();
function rateLimit(uid: string, max = 40, windowMs = 60_000): void {
  const now = Date.now();
  const recent = (hits.get(uid) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    throw new HttpError(429, "Too many requests. Please wait a minute.");
  }
  recent.push(now);
  hits.set(uid, recent);
}

const {
  PORT = "8787",
  R2_ACCOUNT_ID = "",
  R2_ACCESS_KEY = "",
  R2_SECRET_KEY = "",
  R2_BUCKET_NAME = "",
  R2_PUBLIC_URL = "",
  ADMIN_EMAILS = "",
  CORS_ORIGIN = "*",
} = process.env;

if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY || !R2_SECRET_KEY || !R2_BUCKET_NAME) {
  throw new Error("Missing required R2 environment variables.");
}

const resolvedPublicUrl =
  R2_PUBLIC_URL.replace(/\/$/, "") ||
  `https://${R2_BUCKET_NAME}.${R2_ACCOUNT_ID}.r2.dev`;

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY,
    secretAccessKey: R2_SECRET_KEY,
  },
});

const allowedOrigins = CORS_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = express();
app.use((req, res, next) => {
  const requestOrigin = req.headers.origin;
  if (allowedOrigins.includes("*")) {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.setHeader("Access-Control-Allow-Origin", requestOrigin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  return next();
});
app.use(express.json({ limit: "1mb" }));

function isAllowedFolder(input: unknown): input is UploadFolder {
  return (
    typeof input === "string" && ALLOWED_FOLDERS.includes(input as UploadFolder)
  );
}

function getObjectKeyFromPublicUrl(url: string): string {
  const parsed = new URL(url);
  const expectedHost = new URL(resolvedPublicUrl).host;

  if (parsed.host !== expectedHost) {
    throw new Error("URL host does not match configured public R2 host.");
  }

  const key = parsed.pathname.replace(/^\/+/, "");
  if (!key) {
    throw new Error("Object key is missing in URL.");
  }
  return key;
}

function assertUserOwnsPath(uid: string, key: string): void {
  const [folder, fileName] = key.split("/");
  if (!folder || !fileName || !isAllowedFolder(folder)) {
    throw new Error("Invalid object path.");
  }

  if (!fileName.startsWith(`${uid}_`)) {
    throw new Error("Forbidden: you can only modify your own files.");
  }
}

async function requireAuth(
  req: express.Request,
): Promise<{ uid: string; email: string; isAdmin: boolean }> {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";

  if (!token) {
    throw new HttpError(401, "Missing Bearer token.");
  }

  const decoded = await admin
    .auth()
    .verifyIdToken(token)
    .catch(() => {
      throw new HttpError(401, "Invalid or expired token.");
    });
  const email = (decoded.email || "").toLowerCase();
  const adminEmails = ADMIN_EMAILS.split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return {
    uid: decoded.uid,
    email,
    isAdmin: decoded.admin === true || adminEmails.includes(email),
  };
}

async function purgeUserFiles(userId: string): Promise<void> {
  for (const folder of ALLOWED_FOLDERS) {
    let token: string | undefined;
    do {
      const listed = await s3.send(
        new ListObjectsV2Command({
          Bucket: R2_BUCKET_NAME,
          Prefix: `${folder}/${userId}_`,
          ContinuationToken: token,
        }),
      );
      await Promise.all(
        (listed.Contents || [])
          .filter((item) => item.Key)
          .map((item) =>
            s3.send(
              new DeleteObjectCommand({ Bucket: R2_BUCKET_NAME, Key: item.Key! }),
            ),
          ),
      );
      token = listed.IsTruncated ? listed.NextContinuationToken : undefined;
    } while (token);
  }
}

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/sign-upload", async (req, res) => {
  try {
    const auth = await requireAuth(req);
    const { folder, userId, contentType, size } = req.body as {
      folder?: string;
      userId?: string;
      contentType?: string;
      size?: number;
    };

    if (!isAllowedFolder(folder)) {
      return res.status(400).json({ message: "Invalid folder." });
    }

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ message: "Missing userId." });
    }

    if (!auth.isAdmin && auth.uid !== userId) {
      return res.status(403).json({ message: "Forbidden." });
    }

    rateLimit(auth.uid);

    const extension =
      typeof contentType === "string" ? ALLOWED_TYPES[folder][contentType] : undefined;
    if (!extension || typeof contentType !== "string") {
      return res.status(400).json({ message: "File type not allowed." });
    }

    if (
      typeof size !== "number" ||
      !Number.isFinite(size) ||
      size <= 0 ||
      size > MAX_BYTES[folder]
    ) {
      return res.status(400).json({ message: "File is empty or too large." });
    }

    const key = `${folder}/${userId}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 10)}.${extension}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    return res.json({
      uploadUrl,
      publicUrl: `${resolvedPublicUrl}/${key}`,
    });
  } catch (error: any) {
    return res
      .status(error.status || 400)
      .json({ message: error.message || "Upload request failed." });
  }
});

app.post("/delete-object", async (req, res) => {
  try {
    const auth = await requireAuth(req);
    const { url } = req.body as { url?: string };

    if (!url || typeof url !== "string") {
      return res.status(400).json({ message: "Missing url." });
    }

    const key = getObjectKeyFromPublicUrl(url);
    if (!auth.isAdmin) {
      assertUserOwnsPath(auth.uid, key);
    }

    await s3.send(
      new DeleteObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
      }),
    );

    return res.json({ ok: true });
  } catch (error: any) {
    return res
      .status(error.status || 400)
      .json({ message: error.message || "Delete failed." });
  }
});

app.post("/delete-user-photos", async (req, res) => {
  try {
    const auth = await requireAuth(req);
    const { userId } = req.body as { userId?: string };

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ message: "Missing userId." });
    }

    if (!auth.isAdmin && auth.uid !== userId) {
      return res.status(403).json({ message: "Forbidden." });
    }

    await purgeUserFiles(userId);

    return res.json({ ok: true });
  } catch (error: any) {
    return res
      .status(error.status || 400)
      .json({ message: error.message || "Cleanup failed." });
  }
});

app.post("/admin/delete-user", async (req, res) => {
  try {
    const auth = await requireAuth(req);
    if (!auth.isAdmin) {
      throw new HttpError(403, "Forbidden.");
    }
    const { userId } = req.body as { userId?: string };
    if (!userId || typeof userId !== "string") {
      throw new HttpError(400, "Missing userId.");
    }
    if (userId === auth.uid) {
      throw new HttpError(400, "Admins cannot delete themselves here.");
    }
    await purgeUserFiles(userId);
    await admin.auth().deleteUser(userId);
    return res.json({ ok: true });
  } catch (error: any) {
    return res
      .status(error.status || 400)
      .json({ message: error.message || "Delete failed." });
  }
});

app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`R2 signer listening on 0.0.0.0:${PORT}`);
});
