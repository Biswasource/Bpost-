"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAppStore } from "@/store/use-app-store";

export default function NotificationSettingsPage() {
  const { profile, setProfile } = useAppStore();
  const [prefs, setPrefs] = useState({
    notify_likes: profile?.notify_likes ?? true,
    notify_comments: profile?.notify_comments ?? true,
    notify_follows: profile?.notify_follows ?? true,
    notify_messages: profile?.notify_messages ?? true,
  });

  async function togglePref(
    key: keyof typeof prefs,
    value: boolean
  ) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    if (!isSupabaseConfigured() || !profile?.id) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ [key]: value })
      .eq("id", profile.id)
      .select()
      .single();
    if (error) {
      setPrefs((prev) => ({ ...prev, [key]: !value }));
      toast.error("Could not save preference");
    } else if (data) {
      setProfile(data);
      toast.success("Preference updated");
    }
  }

  const rows = [
    { key: "notify_likes" as const, title: "Likes", desc: "When someone likes your post" },
    { key: "notify_comments" as const, title: "Comments & replies", desc: "When someone comments or replies" },
    { key: "notify_follows" as const, title: "New followers", desc: "When someone follows you" },
    { key: "notify_messages" as const, title: "Messages", desc: "When you receive a new chat message" },
  ];

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/settings">
          <ArrowLeft className="h-4 w-4" /> Settings
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">{row.title}</p>
                <p className="text-xs text-muted-foreground">{row.desc}</p>
              </div>
              <Switch
                checked={prefs[row.key]}
                onCheckedChange={(val) => togglePref(row.key, val)}
              />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

