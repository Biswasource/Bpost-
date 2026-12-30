import { NextResponse } from "next/server";
import { getCloudinaryServer, isCloudinaryConfigured } from "@/lib/cloudinary";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const ALLOWED_FOLDERS = new Set(["avatars", "posts", "messages"]);

export async function POST(request: Request) {
  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloudinary is not configured yet. Add your Cloudinary keys to .env.local.",
      },
      { status: 503 }
    );
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const body = await request.json().catch(() => ({}));
  const subFolder =
    typeof body.folder === "string" && ALLOWED_FOLDERS.has(body.folder)
      ? body.folder
      : "posts";
  const baseFolder = process.env.CLOUDINARY_UPLOAD_FOLDER || "bpost";
  const folder = `${baseFolder}/${subFolder}`;
  const timestamp = Math.round(Date.now() / 1000);

  const cloudinary = getCloudinaryServer();
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET!
  );

  return NextResponse.json({
    signature,
    timestamp,
    folder,
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  });
}

