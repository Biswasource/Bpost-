import { NextResponse } from "next/server";
import { getCloudinaryServer, isCloudinaryConfigured } from "@/lib/cloudinary";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: "Cloudinary is not configured" },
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
  const publicId = typeof body.publicId === "string" ? body.publicId : "";
  const resourceType =
    body.resourceType === "video" || body.resourceType === "raw"
      ? body.resourceType
      : "image";

  if (!publicId) {
    return NextResponse.json({ error: "Missing publicId" }, { status: 400 });
  }

  const cloudinary = getCloudinaryServer();
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
  });

  return NextResponse.json({ result });
}

