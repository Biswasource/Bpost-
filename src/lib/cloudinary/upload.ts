import type { MediaType, UploadedMediaDraft } from "@/types";

const MAX_FILE_SIZES: Record<MediaType, number> = {
  image: 10 * 1024 * 1024, // 10 MB
  video: 100 * 1024 * 1024, // 100 MB
  audio: 25 * 1024 * 1024, // 25 MB
};

export function detectMediaType(file: File): MediaType | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

export function validateMediaFile(file: File): {
  valid: boolean;
  mediaType?: MediaType;
  error?: string;
} {
  const mediaType = detectMediaType(file);
  if (!mediaType) {
    return {
      valid: false,
      error: "Unsupported file type. Upload an image, video, or audio file.",
    };
  }
  const limit = MAX_FILE_SIZES[mediaType];
  if (file.size > limit) {
    return {
      valid: false,
      error: `${mediaType.toUpperCase()} file exceeds ${limit / (1024 * 1024)} MB limit.`,
    };
  }
  return { valid: true, mediaType };
}

interface UploadOptions {
  folder?: string;
  onProgress?: (percent: number) => void;
}

export async function uploadToCloudinary(
  file: File,
  options: UploadOptions = {}
): Promise<UploadedMediaDraft> {
  const validation = validateMediaFile(file);
  if (!validation.valid || !validation.mediaType) {
    throw new Error(validation.error ?? "Invalid file");
  }

  const mediaType = validation.mediaType;
  // Cloudinary stores audio under resource_type = "video"
  const resourceType = mediaType === "image" ? "image" : "video";

  const signRes = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      folder: options.folder ?? "posts",
      resourceType,
    }),
  });

  if (!signRes.ok) {
    const err = await signRes.json().catch(() => ({}));
    throw new Error(
      err.error ??
        "Could not get Cloudinary upload signature. Configure Cloudinary in .env.local."
    );
  }

  const { signature, timestamp, cloudName, apiKey, folder } =
    await signRes.json();

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", folder);

  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;

  const result = await new Promise<{
    secure_url: string;
    public_id: string;
    width?: number;
    height?: number;
    duration?: number;
  }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && options.onProgress) {
        options.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error("Invalid response from Cloudinary"));
        }
      } else {
        reject(new Error("Cloudinary upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(formData);
  });

  const thumbnailUrl =
    mediaType === "video"
      ? `https://res.cloudinary.com/${cloudName}/video/upload/so_1,f_jpg,q_auto,w_720/${result.public_id}.jpg`
      : null;

  return {
    id: crypto.randomUUID(),
    media_type: mediaType,
    media_url: result.secure_url,
    cloudinary_public_id: result.public_id,
    thumbnail_url: thumbnailUrl,
    width: result.width ?? null,
    height: result.height ?? null,
    duration: result.duration ?? null,
    position: 0,
  };
}

