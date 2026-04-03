// import {
//   S3Client,
//   PutObjectCommand,
//   DeleteObjectCommand,
//   ListObjectsV2Command,
// } from "@aws-sdk/client-s3";
// import "react-native-get-random-values";

// // Cloudflare R2 Configuration
// const R2_ACCOUNT_ID = process.env.EXPO_PUBLIC_R2_ACCOUNT_ID || "";
// const R2_ACCESS_KEY = process.env.EXPO_PUBLIC_R2_ACCESS_KEY || "";
// const R2_SECRET_KEY = process.env.EXPO_PUBLIC_R2_SECRET_KEY || "";
// const R2_BUCKET_NAME = process.env.EXPO_PUBLIC_R2_BUCKET_NAME || "";

// console.log("🔧 R2 Config Loaded:");
// console.log("Account ID:", R2_ACCOUNT_ID ? "✅ Set" : "❌ Missing");
// console.log("Access Key:", R2_ACCESS_KEY ? "✅ Set" : "❌ Missing");
// console.log("Secret Key:", R2_SECRET_KEY ? "✅ Set" : "❌ Missing");
// console.log("Bucket Name:", R2_BUCKET_NAME ? "✅ Set" : "❌ Missing");

// // Initialize S3 Client for Cloudflare R2
// const s3Client = new S3Client({
//   region: "auto",
//   endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
//   credentials: {
//     accessKeyId: R2_ACCESS_KEY,
//     secretAccessKey: R2_SECRET_KEY,
//   },
// });

// /**
//  * Upload image to Cloudflare R2
//  */
// export async function uploadToCloudflare(
//   uri: string,
//   folder: "lost_items" | "found_items" | "profile_photos",
//   userId: string,
// ): Promise<string> {
//   try {
//     console.log("📤 Starting R2 upload...");
//     console.log("URI:", uri);
//     console.log("Folder:", folder);
//     console.log("User ID:", userId);

//     // Step 1: Fetch image
//     const response = await fetch(uri);
//     if (!response.ok) {
//       throw new Error(`Failed to fetch image: ${response.status}`);
//     }

//     const blob = await response.blob();
//     console.log("📦 Image loaded, size:", blob.size, "bytes");

//     const arrayBuffer = await blob.arrayBuffer();
//     const buffer = new Uint8Array(arrayBuffer);

//     // Step 2: Generate filename
//     const timestamp = Date.now();
//     const randomId = Math.random().toString(36).substring(7);
//     const filename = `${folder}/${userId}_${timestamp}_${randomId}.jpg`;
//     console.log("📁 Filename:", filename);

//     // Step 3: Upload to R2
//     const command = new PutObjectCommand({
//       Bucket: R2_BUCKET_NAME,
//       Key: filename,
//       Body: buffer,
//       ContentType: "image/jpeg",
//     });

//     console.log("⬆️ Sending to R2...");
//     const result = await s3Client.send(command);
//     console.log("✅ Upload response:", result.$metadata.httpStatusCode);

//     // Step 4: Construct public URL
//     const publicUrl = `https://pub-${R2_ACCOUNT_ID.substring(0, 12)}.r2.dev/${filename}`;
//     console.log("🌐 Public URL:", publicUrl);

//     return publicUrl;
//   } catch (error: any) {
//     console.error("❌ R2 Upload Error:");
//     console.error("Message:", error.message);
//     console.error("Code:", error.Code || error.code);
//     console.error("Name:", error.name);
//     console.error("Full error:", JSON.stringify(error, null, 2));

//     throw new Error(`Failed to upload to Cloudflare R2: ${error.message}`);
//   }
// }

// /**
//  * Delete from Cloudflare R2
//  */
// export async function deleteFromCloudflare(url: string): Promise<void> {
//   try {
//     const urlParts = url.split("/");
//     const filename = urlParts.slice(-2).join("/");
//     console.log("🗑️ Deleting:", filename);

//     const command = new DeleteObjectCommand({
//       Bucket: R2_BUCKET_NAME,
//       Key: filename,
//     });

//     await s3Client.send(command);
//     console.log("✅ Deleted successfully");
//   } catch (error: any) {
//     console.error("❌ Delete error:", error.message);
//   }
// }

// /**
//  * Delete all user photos
//  */
// export async function deleteUserPhotos(userId: string): Promise<void> {
//   const folders = ["lost_items", "found_items", "profile_photos"];

//   for (const folder of folders) {
//     try {
//       console.log(`🗑️ Deleting ${folder} for user:`, userId);

//       const listCommand = new ListObjectsV2Command({
//         Bucket: R2_BUCKET_NAME,
//         Prefix: `${folder}/${userId}_`,
//       });

//       const listResult = await s3Client.send(listCommand);

//       if (listResult.Contents && listResult.Contents.length > 0) {
//         for (const object of listResult.Contents) {
//           if (object.Key) {
//             const deleteCommand = new DeleteObjectCommand({
//               Bucket: R2_BUCKET_NAME,
//               Key: object.Key,
//             });
//             await s3Client.send(deleteCommand);
//             console.log("✅ Deleted:", object.Key);
//           }
//         }
//       }
//     } catch (error: any) {
//       console.error(`❌ Error deleting ${folder}:`, error.message);
//     }
//   }
// }







import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import "react-native-get-random-values";

// Cloudflare R2 Configuration
const R2_ACCOUNT_ID = process.env.EXPO_PUBLIC_R2_ACCOUNT_ID || "";
const R2_ACCESS_KEY = process.env.EXPO_PUBLIC_R2_ACCESS_KEY || "";
const R2_SECRET_KEY = process.env.EXPO_PUBLIC_R2_SECRET_KEY || "";
const R2_BUCKET_NAME = process.env.EXPO_PUBLIC_R2_BUCKET_NAME || "";

console.log("🔧 R2 Config Loaded:");
console.log("Account ID:", R2_ACCOUNT_ID ? "✅ Set" : "❌ Missing");
console.log("Access Key:", R2_ACCESS_KEY ? "✅ Set" : "❌ Missing");
console.log("Secret Key:", R2_SECRET_KEY ? "✅ Set" : "❌ Missing");
console.log("Bucket Name:", R2_BUCKET_NAME ? "✅ Set" : "❌ Missing");

// Initialize S3 Client
const s3Client = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY,
    secretAccessKey: R2_SECRET_KEY,
  },
});

/**
 * Convert URI → ArrayBuffer (React Native compatible)
 */
async function getArrayBufferFromUri(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.status}`);
  }

  const blob = await response.blob();

  // ✅ FIX: RN compatible conversion
  const arrayBuffer = await new Response(blob).arrayBuffer();
  return arrayBuffer;
}

/**
 * Upload image to Cloudflare R2
 */
export async function uploadToCloudflare(
  uri: string,
  folder: "lost_items" | "found_items" | "profile_photos",
  userId: string,
): Promise<string> {
  try {
    console.log("📤 Starting R2 upload...");
    console.log("URI:", uri);
    console.log("Folder:", folder);
    console.log("User ID:", userId);

    // Step 1: Convert image
    const arrayBuffer = await getArrayBufferFromUri(uri);

    // Step 2: Generate filename
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(7);
    const filename = `${folder}/${userId}_${timestamp}_${randomId}.jpg`;

    console.log("📁 Filename:", filename);

    // Step 3: Upload
    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: filename,
      Body: arrayBuffer,
      ContentType: "image/jpeg",
    });

    console.log("⬆️ Uploading to R2...");
    const result = await s3Client.send(command);

    console.log("✅ Upload response:", result.$metadata.httpStatusCode);

    // Step 4: Public URL
    const publicUrl = `https://pub-${R2_ACCOUNT_ID.substring(0, 12)}.r2.dev/${filename}`;
    console.log("🌐 Public URL:", publicUrl);

    return publicUrl;
  } catch (error: any) {
    console.error("❌ R2 Upload Error:");
    console.error("Message:", error.message);
    console.error("Full error:", JSON.stringify(error, null, 2));

    throw new Error(`Failed to upload to Cloudflare R2: ${error.message}`);
  }
}

/**
 * Delete single file from Cloudflare R2
 */
export async function deleteFromCloudflare(url: string): Promise<void> {
  try {
    const urlParts = url.split("/");
    const filename = urlParts.slice(-2).join("/");

    console.log("🗑️ Deleting:", filename);

    const command = new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: filename,
    });

    await s3Client.send(command);

    console.log("✅ Deleted successfully");
  } catch (error: any) {
    console.error("❌ Delete error:", error.message);
  }
}

/**
 * Delete all user photos (lost, found, profile)
 */
export async function deleteUserPhotos(userId: string): Promise<void> {
  const folders = ["lost_items", "found_items", "profile_photos"];

  for (const folder of folders) {
    try {
      console.log(`🗑️ Deleting ${folder} for user:`, userId);

      const listCommand = new ListObjectsV2Command({
        Bucket: R2_BUCKET_NAME,
        Prefix: `${folder}/${userId}_`,
      });

      const listResult = await s3Client.send(listCommand);

      if (listResult.Contents && listResult.Contents.length > 0) {
        for (const object of listResult.Contents) {
          if (object.Key) {
            const deleteCommand = new DeleteObjectCommand({
              Bucket: R2_BUCKET_NAME,
              Key: object.Key,
            });

            await s3Client.send(deleteCommand);
            console.log("✅ Deleted:", object.Key);
          }
        }
      } else {
        console.log(`ℹ️ No files found in ${folder}`);
      }
    } catch (error: any) {
      console.error(`❌ Error deleting ${folder}:`, error.message);
    }
  }
}