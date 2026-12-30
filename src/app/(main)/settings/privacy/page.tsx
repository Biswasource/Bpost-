"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import type { Profile } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getInitials } from "@/lib/utils";
import { useAppStore } from "@/store/use-app-store";

export default function PrivacySettingsPage() {
  const { profile, setProfile } = useAppStore();
  const [isPrivate, setIsPrivate] = useState(profile?.is_private ?? false);
  const [blocked, setBlocked] = useState<Profile[]>([]);

  useEffect(() => {
    setIsPrivate(profile?.is_private ?? false);
    if (!isSupabaseConfigured() || !profile?.id) return;
    const supabase = createClient();
    supabase
      .from("blocks")
      .select("blocked:profiles!blocks_blocked_id_fkey(*)")
      .eq("blocker_id", profile.id)
      .then(({ data }) => {
        const list = (data ?? [])
          .map((row) => {
            const p = (row as unknown as { blocked: Profile | Profile[] }).blocked;
            return Array.isArray(p) ? p[0] : p;
          })
          .filter(Boolean);
        setBlocked(list);
      });
  }, [profile]);

  async function togglePrivate(next: boolean) {
    setIsPrivate(next);
    if (!isSupabaseConfigured() || !profile?.id) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ is_private: next })
      .eq("id", profile.id)
      .select()
      .single();
    if (error) {
      setIsPrivate(!next);
      toast.error("Could not update privacy setting");
    } else if (data) {
      setProfile(data);
      toast.success(next ? "Account is now private" : "Account is now public");
    }
  }

  async function unblock(targetId: string) {
    if (!profile?.id) return;
    const supabase = createClient();
    await supabase
      .from("blocks")
      .delete()
      .eq("blocker_id", profile.id)
      .eq("blocked_id", targetId);
    setBlocked((prev) => prev.filter((u) => u.id !== targetId));
    toast.success("User unblocked");
  }

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/settings">
          <ArrowLeft className="h-4 w-4" /> Settings
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Account Privacy</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Private account</p>
            <p className="text-xs text-muted-foreground">
              Only your followers can see your posts when enabled.
            </p>
          </div>
          <Switch checked={isPrivate} onCheckedChange={togglePrivate} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Blocked Accounts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {blocked.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You haven&apos;t blocked anyone.
            </p>
          ) : (
            blocked.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={u.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {getInitials(u.display_name ?? u.username)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{u.display_name || u.username}</p>
                    <p className="text-xs text-muted-foreground">@{u.username}</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => unblock(u.id)}>
                  Unblock
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

