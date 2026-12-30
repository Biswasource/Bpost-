"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Check, Loader2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { profileSetupSchema } from "@/lib/validations";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { uploadToCloudinary } from "@/lib/cloudinary/upload";
import { generateUsernameSuggestion, getInitials } from "@/lib/utils";
import { useAppStore } from "@/store/use-app-store";

type Values = z.infer<typeof profileSetupSchema>;

export default function OnboardingPage() {
  const router = useRouter();
  const { setProfile } = useAppStore();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPublicId, setAvatarPublicId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");

  const form = useForm<Values>({
    resolver: zodResolver(profileSetupSchema),
    defaultValues: { username: "", display_name: "", bio: "", website: "" },
  });

  const watchedUsername = form.watch("username");

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) {
        const suggestion = generateUsernameSuggestion(user.email);
        form.setValue("username", suggestion);
        form.setValue("display_name", user.email.split("@")[0]);
      }
    });
  }, [form]);

  useEffect(() => {
    const clean = watchedUsername.trim().toLowerCase();
    if (!clean || !/^[a-z0-9_]{3,24}$/.test(clean) || !isSupabaseConfigured()) {
      setUsernameStatus("idle");
      return;
    }

    const timer = setTimeout(async () => {
      setUsernameStatus("checking");
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", clean)
        .maybeSingle();

      if (!data || data.id === user?.id) {
        setUsernameStatus("available");
      } else {
        setUsernameStatus("taken");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [watchedUsername]);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const uploaded = await uploadToCloudinary(file, { folder: "avatars" });
      setAvatarUrl(uploaded.media_url);
      setAvatarPublicId(uploaded.cloudinary_public_id);
      toast.success("Profile picture uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  }

  async function onSubmit(values: Values) {
    if (!isSupabaseConfigured()) {
      toast.error("Supabase is not configured yet.");
      return;
    }
    if (usernameStatus === "taken") {
      toast.error("That username is already taken");
      return;
    }
    setIsSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again");

      const { data, error } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          username: values.username.toLowerCase(),
          display_name: values.display_name,
          bio: values.bio ?? "",
          website: values.website || null,
          avatar_url: avatarUrl,
          avatar_public_id: avatarPublicId,
          profile_completed: true,
        })
        .select()
        .single();

      if (error) throw error;
      if (data) setProfile(data);
      toast.success("Profile created! Welcome to BPost.");
      router.push("/home");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Set up your profile</CardTitle>
        <CardDescription>
          Step 2 of 2 · Pick a username and avatar (you can skip the photo)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <Avatar className="h-24 w-24">
                <AvatarImage src={avatarUrl ?? undefined} />
                <AvatarFallback className="text-xl">
                  {getInitials(form.watch("display_name") || watchedUsername)}
                </AvatarFallback>
              </Avatar>
              <label
                htmlFor="avatar-upload"
                className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-sm transition-transform hover:scale-105"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleAvatarChange}
                  disabled={isUploading}
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">Optional profile photo</p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="onb-username">Username</Label>
              <button
                type="button"
                onClick={() =>
                  form.setValue(
                    "username",
                    generateUsernameSuggestion(
                      form.getValues("display_name") || "creator"
                    )
                  )
                }
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Sparkles className="h-3 w-3" /> Suggest
              </button>
            </div>
            <div className="relative">
              <Input
                id="onb-username"
                placeholder="your_username"
                {...form.register("username")}
                onChange={(e) =>
                  form.setValue(
                    "username",
                    e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                  )
                }
              />
              {usernameStatus === "checking" && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
              {usernameStatus === "available" && (
                <Check className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" />
              )}
              {usernameStatus === "taken" && (
                <X className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-destructive" />
              )}
            </div>
            {usernameStatus === "taken" && (
              <p className="text-xs text-destructive">Username is already taken</p>
            )}
            {form.formState.errors.username && (
              <p className="text-xs text-destructive">
                {form.formState.errors.username.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-name">Display name</Label>
            <Input
              id="onb-name"
              placeholder="Your name"
              {...form.register("display_name")}
            />
            {form.formState.errors.display_name && (
              <p className="text-xs text-destructive">
                {form.formState.errors.display_name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-bio">Bio (optional)</Label>
            <Textarea
              id="onb-bio"
              placeholder="Tell people what you're into..."
              {...form.register("bio")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isSaving || isUploading}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            Complete setup
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

