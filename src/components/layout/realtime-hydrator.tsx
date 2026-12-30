"use client";

import { useEffect } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAppStore } from "@/store/use-app-store";

export function RealtimeHydrator() {
  const {
    setProfile,
    setUnreadNotifications,
    incrementUnreadNotifications,
    setUnreadMessages,
    incrementUnreadMessages,
  } = useAppStore();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let mounted = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      const [{ data: profile }, { count: notifCount }, { data: convs }] =
        await Promise.all([
          supabase.from("profiles").select("*").eq("id", user.id).single(),
          supabase
            .from("notifications")
            .select("*", { count: "exact", head: true })
            .eq("recipient_id", user.id)
            .eq("is_read", false),
          supabase
            .from("conversation_participants")
            .select("conversation_id")
            .eq("user_id", user.id),
        ]);

      if (!mounted) return;
      if (profile) setProfile(profile);
      setUnreadNotifications(notifCount ?? 0);

      if (convs && convs.length > 0) {
        const ids = convs.map((c) => c.conversation_id);
        const { count: msgCount } = await supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .in("conversation_id", ids)
          .neq("sender_id", user.id)
          .eq("is_read", false);
        if (mounted) setUnreadMessages(msgCount ?? 0);
      }

      channel = supabase
        .channel(`app-badges-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `recipient_id=eq.${user.id}`,
          },
          () => incrementUnreadNotifications()
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
          },
          (payload) => {
            if (payload.new && payload.new.sender_id !== user.id) {
              incrementUnreadMessages();
            }
          }
        )
        .subscribe();
    }

    init();

    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [
    setProfile,
    setUnreadNotifications,
    incrementUnreadNotifications,
    setUnreadMessages,
    incrementUnreadMessages,
  ]);

  return null;
}

