import { v2 as cloudinary } from "cloudinary";

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET &&
      !process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME.includes("your-cloudinary")
  );
}

export function getCloudinaryServer() {
  cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

export function getOptimizedImageUrl(url: string, width = 1080): string {
  if (!url || !url.includes("res.cloudinary.com")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width},c_limit/`);
}

export function getVideoThumbnailUrl(publicId: string, cloudName?: string): string {
  const name = cloudName ?? process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!name || !publicId) return "";
  return `https://res.cloudinary.com/${name}/video/upload/so_1,f_jpg,q_auto,w_720/${publicId}.jpg`;
}

