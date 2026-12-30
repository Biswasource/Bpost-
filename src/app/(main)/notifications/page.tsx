"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Heart,
  Loader2,
  MessageCircle,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { NotificationItem } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn, formatRelativeTime, getInitials } from "@/lib/utils";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAppStore } from "@/store/use-app-store";

export default function NotificationsPage() {
  const { profile, setUnreadNotifications } = useAppStore();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured() || !profile?.id) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data } = await supabase
      .from("notifications")
      .select(
        `
        id, recipient_id, actor_id, type, post_id, comment_id, conversation_id, is_read, created_at,
        actor:profiles!notifications_actor_id_fkey(id, username, display_name, avatar_url)
      `
      )
      .eq("recipient_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50);

    const formatted: NotificationItem[] = (data ?? []).map((row) => {
      const r = row as unknown as NotificationItem & {
        actor: NotificationItem["actor"] | NotificationItem["actor"][];
      };
      return {
        ...r,
        actor: Array.isArray(r.actor) ? r.actor[0] : r.actor,
      };
    });
    setItems(formatted);
    setUnreadNotifications(formatted.filter((n) => !n.is_read).length);
    setLoading(false);
  }, [profile?.id, setUnreadNotifications]);

  useEffect(() => {
    load();
  }, [load]);

  async function markAllRead() {
    if (!profile?.id || !isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_id", profile.id)
      .eq("is_read", false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadNotifications(0);
    toast.success("All notifications marked as read");
  }

  async function deleteNotification(id: string) {
    if (!profile?.id) return;
    const supabase = createClient();
    await supabase.from("notifications").delete().eq("id", id);
    setItems((prev) => prev.filter((n) => n.id !== id));
  }

  function getHref(n: NotificationItem): string {
    if (n.type === "message" && n.conversation_id)
      return `/messages/${n.conversation_id}`;
    if (n.post_id) return `/post/${n.post_id}`;
    return `/profile/${n.actor?.username ?? "user"}`;
  }

  function getCopy(n: NotificationItem): string {
    switch (n.type) {
      case "like":
        return "liked your post";
      case "comment":
        return "commented on your post";
      case "reply":
        return "replied to your comment";
      case "follow":
        return "started following you";
      case "message":
        return "sent you a message";
      default:
        return "interacted with your content";
    }
  }

  function getIcon(type: NotificationItem["type"]) {
    if (type === "like") return <Heart className="h-4 w-4 text-rose-500" />;
    if (type === "follow") return <UserPlus className="h-4 w-4 text-sky-500" />;
    return <MessageCircle className="h-4 w-4 text-emerald-500" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Likes, comments, replies, follows, and messages
          </p>
        </div>
        {items.some((n) => !n.is_read) && (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-2">
            <Bell className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">You&apos;re all caught up</p>
            <p className="text-sm text-muted-foreground">
              New activity will show up here in real time.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:bg-accent/40",
                !n.is_read && "border-primary/30 bg-accent/30"
              )}
            >
              <Link
                href={getHref(n)}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <div className="relative">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={n.actor?.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {getInitials(
                        n.actor?.display_name ?? n.actor?.username
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-card bg-background">
                    {getIcon(n.type)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">
                      {n.actor?.display_name || n.actor?.username || "Someone"}
                    </span>{" "}
                    <span className="text-muted-foreground">{getCopy(n)}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatRelativeTime(n.created_at)}
                  </p>
                </div>
              </Link>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => deleteNotification(n.id)}
                aria-label="Delete notification"
              >
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

