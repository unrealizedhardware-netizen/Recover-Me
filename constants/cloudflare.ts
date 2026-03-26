// Cloudflare R2 Configuration
export const R2_CONFIG = {
  accountId: "a1d58b4e113f210c8775896b5632f663", // From Cloudflare dashboard
  accessKeyId: "f554491c3fe34a9955551138e44c7b8f",
  secretAccessKey:
    "68f84420efc3bf9fe58fbd8d046f759bbed13c44c6217df2b76b9075b104bccf",
  bucketName: "recover-me-storage",
  publicUrl: "https://pub-132a6f621fd84ecaae29ab456bc70b6f.r2.dev", // Your Public R2.dev URL
};

export async function uploadToR2(
  file: Blob,
  fileName: string,
  folder: "lost_items" | "found_items" | "profile_photos",
): Promise<string> {
  const url = `${R2_CONFIG.publicUrl}/${folder}/${fileName}`;

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  });

  if (!response.ok) {
    throw new Error("Upload failed");
  }

  return url;
}

export async function deleteFromR2(fileUrl: string): Promise<void> {
  await fetch(fileUrl, {
    method: "DELETE",
  });
}
