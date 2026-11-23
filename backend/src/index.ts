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
    throw new Error("Missing Bearer token.");
  }

  const decoded = await admin.auth().verifyIdToken(token);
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

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/sign-upload", async (req, res) => {
  try {
    const auth = await requireAuth(req);
    const { folder, userId, contentType } = req.body as {
      folder?: string;
      userId?: string;
      contentType?: string;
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

    const mime =
      typeof contentType === "string" && contentType.includes("/")
        ? contentType
        : "application/octet-stream";

    const extension = mime.includes("png")
      ? "png"
      : mime.includes("webp")
        ? "webp"
        : mime.includes("gif")
          ? "gif"
          : mime.includes("video")
            ? "mp4"
            : mime.includes("audio")
              ? "m4a"
              : "jpg";

    const key = `${folder}/${userId}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 10)}.${extension}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      ContentType: mime,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    return res.json({
      uploadUrl,
      publicUrl: `${resolvedPublicUrl}/${key}`,
    });
  } catch (error: any) {
    return res.status(401).json({ message: error.message || "Unauthorized." });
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
    return res.status(400).json({ message: error.message || "Delete failed." });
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

    const cleanupFolders: UploadFolder[] = [
      "lost_items",
      "found_items",
      "profile_photos",
      "chat_photos",
      "chat_videos",
      "chat_audio",
    ];

    for (const folder of cleanupFolders) {
      const prefix = `${folder}/${userId}_`;
      const listed = await s3.send(
        new ListObjectsV2Command({
          Bucket: R2_BUCKET_NAME,
          Prefix: prefix,
        }),
      );

      for (const item of listed.Contents || []) {
        if (!item.Key) continue;
        await s3.send(
          new DeleteObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: item.Key,
          }),
        );
      }
    }

    return res.json({ ok: true });
  } catch (error: any) {
    return res
      .status(400)
      .json({ message: error.message || "Cleanup failed." });
  }
});

app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`R2 signer listening on 0.0.0.0:${PORT}`);
});
