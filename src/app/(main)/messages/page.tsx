"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { ConversationPreview, Profile } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { formatRelativeTime, getInitials } from "@/lib/utils";
import { useAppStore } from "@/store/use-app-store";

export default function MessagesPage() {
  const router = useRouter();
  const { profile } = useAppStore();
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [foundUsers, setFoundUsers] = useState<Profile[]>([]);

  const loadConversations = useCallback(async () => {
    if (!isSupabaseConfigured() || !profile?.id) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data: myRows } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", profile.id);

    const convIds = (myRows ?? []).map((r) => r.conversation_id);
    if (convIds.length === 0) {
      setConversations([]);
      setLoading(false);
      return;
    }

    const [{ data: convs }, { data: participants }, { data: msgs }] =
      await Promise.all([
        supabase
          .from("conversations")
          .select("id, updated_at")
          .in("id", convIds)
          .order("updated_at", { ascending: false }),
        supabase
          .from("conversation_participants")
          .select(
            "conversation_id, user:profiles!conversation_participants_user_id_fkey(id, username, display_name, avatar_url)"
          )
          .in("conversation_id", convIds)
          .neq("user_id", profile.id),
        supabase
          .from("messages")
          .select("*")
          .in("conversation_id", convIds)
          .order("created_at", { ascending: false }),
      ]);

    const otherMap = new Map<string, ConversationPreview["other_user"]>();
    for (const row of (participants ?? []) as unknown as Array<{
      conversation_id: string;
      user: ConversationPreview["other_user"] | ConversationPreview["other_user"][];
    }>) {
      const u = Array.isArray(row.user) ? row.user[0] : row.user;
      if (u) otherMap.set(row.conversation_id, u);
    }

    const previews: ConversationPreview[] = (convs ?? [])
      .map((c) => {
        const other = otherMap.get(c.id);
        if (!other) return null;
        const convMsgs = (msgs ?? []).filter((m) => m.conversation_id === c.id);
        return {
          id: c.id,
          updated_at: c.updated_at,
          other_user: other,
          last_message: convMsgs[0] ?? null,
          unread_count: convMsgs.filter(
            (m) => m.sender_id !== profile.id && !m.is_read
          ).length,
        };
      })
      .filter((x): x is ConversationPreview => x !== null);

    setConversations(previews);
    setLoading(false);
  }, [profile?.id]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!newChatOpen || !isSupabaseConfigured() || !userQuery.trim()) {
      setFoundUsers([]);
      return;
    }
    const timer = setTimeout(async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${userQuery}%,display_name.ilike.%${userQuery}%`)
        .neq("id", profile?.id ?? "")
        .limit(10);
      setFoundUsers(data ?? []);
    }, 250);
    return () => clearTimeout(timer);
  }, [userQuery, newChatOpen, profile?.id]);

  async function startChat(otherUserId: string) {
    try {
      const supabase = createClient();
      const { data: convId, error } = await supabase.rpc(
        "get_or_create_conversation",
        { other_user_id: otherUserId }
      );
      if (error) throw error;
      setNewChatOpen(false);
      router.push(`/messages/${convId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start chat");
    }
  }

  const filtered = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.other_user.username ?? "").toLowerCase().includes(q) ||
      (c.other_user.display_name ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
          <p className="text-sm text-muted-foreground">
            Real-time 1:1 conversations
          </p>
        </div>
        <Button size="sm" onClick={() => setNewChatOpen(true)}>
          <UserPlus className="h-4 w-4" />
          New chat
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations..."
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">No conversations yet</p>
            <p className="text-sm text-muted-foreground">
              Start a new chat with anyone on BPost.
            </p>
            <Button size="sm" onClick={() => setNewChatOpen(true)}>
              Start a conversation
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((conv) => (
            <Link
              key={conv.id}
              href={`/messages/${conv.id}`}
              className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:bg-accent/50"
            >
              <Avatar className="h-11 w-11">
                <AvatarImage src={conv.other_user.avatar_url ?? undefined} />
                <AvatarFallback>
                  {getInitials(
                    conv.other_user.display_name ?? conv.other_user.username
                  )}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold">
                    {conv.other_user.display_name || conv.other_user.username}
                  </p>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatRelativeTime(
                      conv.last_message?.created_at ?? conv.updated_at
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-muted-foreground">
                    {conv.last_message?.content ||
                      (conv.last_message?.message_type === "image"
                        ? "Sent an image"
                        : conv.last_message?.message_type === "video"
                          ? "Sent a video"
                          : conv.last_message?.message_type === "audio"
                            ? "Sent an audio clip"
                            : "Start chatting...")}
                  </p>
                  {conv.unread_count > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                      {conv.unread_count}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start a new conversation</DialogTitle>
          </DialogHeader>
          <Input
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder="Search by username or name..."
          />
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {foundUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => startChat(u.id)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-accent cursor-pointer"
              >
                <Avatar className="h-9 w-9">
                  <AvatarImage src={u.avatar_url ?? undefined} />
                  <AvatarFallback>
                    {getInitials(u.display_name ?? u.username)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">
                    {u.display_name || u.username}
                  </p>
                  <p className="text-xs text-muted-foreground">@{u.username}</p>
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

