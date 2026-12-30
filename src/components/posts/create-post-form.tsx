"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  Hash,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Mic,
  Users,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { PostType, PostVisibility, UploadedMediaDraft } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { uploadToCloudinary } from "@/lib/cloudinary/upload";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { extractHashtags } from "@/lib/utils";
import { useAppStore } from "@/store/use-app-store";

export function CreatePostForm({ onCreated }: { onCreated?: () => void }) {
  const router = useRouter();
  const { profile } = useAppStore();

  const [content, setContent] = useState("");
  const [location, setLocation] = useState("");
  const [hashtagInput, setHashtagInput] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>("public");
  const [media, setMedia] = useState<UploadedMediaDraft[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploading(true);
    setUploadProgress(0);
    try {
      const uploaded: UploadedMediaDraft[] = [];
      for (const file of files) {
        const draft = await uploadToCloudinary(file, {
          folder: "posts",
          onProgress: (p) => setUploadProgress(p),
        });
        uploaded.push({ ...draft, position: media.length + uploaded.length });
      }
      setMedia((prev) => [...prev, ...uploaded]);
      toast.success(
        uploaded.length === 1
          ? "Media uploaded"
          : `${uploaded.length} files uploaded`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      e.target.value = "";
    }
  }

  function removeMedia(id: string) {
    setMedia((prev) => prev.filter((item) => item.id !== id));
  }

  function resolvePostType(items: UploadedMediaDraft[]): PostType {
    if (items.length === 0) return "text";
    const types = new Set(items.map((m) => m.media_type));
    if (types.size > 1) return "mixed";
    return items[0].media_type;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && media.length === 0) {
      toast.error("Write something or attach media to publish");
      return;
    }
    if (!isSupabaseConfigured() || !profile?.id) {
      toast.error("Sign in with Supabase connected to publish posts");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const postType = resolvePostType(media);

      const { data: post, error: postError } = await supabase
        .from("posts")
        .insert({
          user_id: profile.id,
          content: content.trim(),
          post_type: postType,
          visibility,
          location: location.trim() || null,
        })
        .select()
        .single();

      if (postError || !post) throw postError ?? new Error("Post failed");

      if (media.length > 0) {
        const rows = media.map((m, i) => ({
          post_id: post.id,
          media_type: m.media_type,
          media_url: m.media_url,
          cloudinary_public_id: m.cloudinary_public_id,
          thumbnail_url: m.thumbnail_url ?? null,
          width: m.width ?? null,
          height: m.height ?? null,
          duration: m.duration ?? null,
          position: i,
        }));
        const { error: mediaError } = await supabase
          .from("post_media")
          .insert(rows);
        if (mediaError) throw mediaError;
      }

      const tags = Array.from(
        new Set([
          ...extractHashtags(content),
          ...hashtagInput
            .split(/[\s,]+/)
            .map((t) => t.replace(/^#/, "").toLowerCase().replace(/[^a-z0-9_]/g, ""))
            .filter(Boolean),
        ])
      );

      for (const name of tags) {
        const { data: tagRow } = await supabase
          .from("hashtags")
          .upsert({ name }, { onConflict: "name" })
          .select("id")
          .single();
        if (tagRow?.id) {
          await supabase
            .from("post_hashtags")
            .upsert({ post_id: post.id, hashtag_id: tagRow.id });
        }
      }

      toast.success("Post published!");
      setContent("");
      setLocation("");
      setHashtagInput("");
      setMedia([]);
      onCreated?.();
      router.push("/home");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish post");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create a new post</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share a thought, story, or #hashtag..."
            rows={4}
            className="text-[15px]"
          />

          {media.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {media.map((item) => (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-border bg-muted/50"
                >
                  {item.media_type === "image" && (
                    <img
                      src={item.media_url}
                      alt="Upload preview"
                      className="h-32 w-full object-cover"
                    />
                  )}
                  {item.media_type === "video" && (
                    <video
                      src={item.media_url}
                      className="h-32 w-full object-cover"
                    />
                  )}
                  {item.media_type === "audio" && (
                    <div className="flex h-32 items-center justify-center p-2">
                      <audio src={item.media_url} controls className="w-full" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(item.id)}
                    aria-label="Remove media"
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {uploading && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Uploading to Cloudinary...
                </span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-primary transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="post-location" className="text-xs">
                Location (optional)
              </Label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="post-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City or place"
                  className="pl-8 h-9 text-sm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="post-hashtags" className="text-xs">
                Hashtags (optional)
              </Label>
              <div className="relative">
                <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="post-hashtags"
                  value={hashtagInput}
                  onChange={(e) => setHashtagInput(e.target.value)}
                  placeholder="design, nextjs, photo"
                  className="pl-8 h-9 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-1">
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                <ImageIcon className="h-4 w-4" />
                Images
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={handleFilesSelected}
                  disabled={uploading}
                />
              </label>
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                <Video className="h-4 w-4" />
                Video
                <input
                  type="file"
                  accept="video/*"
                  className="sr-only"
                  onChange={handleFilesSelected}
                  disabled={uploading}
                />
              </label>
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                <Mic className="h-4 w-4" />
                Audio
                <input
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  onChange={handleFilesSelected}
                  disabled={uploading}
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5">
                {(
                  [
                    { id: "public", icon: Globe, label: "Public" },
                    { id: "followers", icon: Users, label: "Followers" },
                    { id: "private", icon: Lock, label: "Private" },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setVisibility(opt.id)}
                      title={opt.label}
                      className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors cursor-pointer ${
                        visibility === opt.id
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>

              <Button type="submit" disabled={submitting || uploading}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Publish
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

