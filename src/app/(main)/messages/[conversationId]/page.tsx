"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Loader2,
  Paperclip,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Message, Profile } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatRelativeTime, getInitials } from "@/lib/utils";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { uploadToCloudinary } from "@/lib/cloudinary/upload";
import { useAppStore } from "@/store/use-app-store";

export default function ConversationPage() {
  const params = useParams<{ conversationId: string }>();
  const conversationId = params.conversationId;
  const { profile, setUnreadMessages } = useAppStore();

  const [otherUser, setOtherUser] = useState<Pick<
    Profile,
    "id" | "username" | "display_name" | "avatar_url"
  > | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingChannelRef = useRef<ReturnType<
    ReturnType<typeof createClient>["channel"]
  > | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (!isSupabaseConfigured() || !profile?.id || !conversationId) {
      setLoading(false);
      return;
    }
    const supabase = createClient();

    async function load() {
      const [{ data: parts }, { data: msgs }] = await Promise.all([
        supabase
          .from("conversation_participants")
          .select(
            "user:profiles!conversation_participants_user_id_fkey(id, username, display_name, avatar_url)"
          )
          .eq("conversation_id", conversationId)
          .neq("user_id", profile!.id),
        supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true })
          .limit(100),
      ]);

      const rawUser = (
        parts as unknown as Array<{
          user:
            | Pick<Profile, "id" | "username" | "display_name" | "avatar_url">
            | Pick<Profile, "id" | "username" | "display_name" | "avatar_url">[];
        }>
      )?.[0]?.user;
      setOtherUser(Array.isArray(rawUser) ? rawUser[0] : rawUser ?? null);
      setMessages(msgs ?? []);

      await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("conversation_id", conversationId)
        .neq("sender_id", profile!.id)
        .eq("is_read", false);
      setUnreadMessages(0);
      setLoading(false);
    }

    load();

    const channel = supabase
      .channel(`conv-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
          );
          if (newMsg.sender_id !== profile.id) {
            supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", newMsg.id);
          }
        }
      )
      .on("broadcast", { event: "typing" }, (payload) => {
        if (payload.payload?.userId !== profile.id) {
          setOtherTyping(true);
          setTimeout(() => setOtherTyping(false), 2500);
        }
      })
      .subscribe();

    typingChannelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, profile?.id, setUnreadMessages, profile]);

  async function sendMessage(
    payload: Partial<Message> & { message_type: Message["message_type"] }
  ) {
    if (!profile?.id || !isSupabaseConfigured()) return;
    setSending(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: profile.id,
        message_type: payload.message_type,
        content: payload.content ?? "",
        media_url: payload.media_url ?? null,
        cloudinary_public_id: payload.cloudinary_public_id ?? null,
      });
      if (error) throw error;
    } catch {
      toast.error("Could not send message");
    } finally {
      setSending(false);
    }
  }

  async function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    await sendMessage({ message_type: "text", content: trimmed });
  }

  async function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadToCloudinary(file, { folder: "messages" });
      await sendMessage({
        message_type: uploaded.media_type,
        media_url: uploaded.media_url,
        cloudinary_public_id: uploaded.cloudinary_public_id,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleDeleteMessage(id: string) {
    if (!profile?.id) return;
    const supabase = createClient();
    await supabase
      .from("messages")
      .delete()
      .eq("id", id)
      .eq("sender_id", profile.id);
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }

  function emitTyping() {
    typingChannelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: profile?.id },
    });
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card lg:h-[calc(100vh-3rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Button variant="ghost" size="icon-sm" asChild>
          <Link href="/messages" aria-label="Back to messages">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <Link
          href={otherUser?.username ? `/profile/${otherUser.username}` : "#"}
          className="flex items-center gap-3 min-w-0"
        >
          <Avatar className="h-9 w-9">
            <AvatarImage src={otherUser?.avatar_url ?? undefined} />
            <AvatarFallback>
              {getInitials(otherUser?.display_name ?? otherUser?.username)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {otherUser?.display_name || otherUser?.username || "Conversation"}
            </p>
            <p className="text-xs text-muted-foreground">
              {otherTyping
                ? "Typing..."
                : otherUser?.username
                  ? `@${otherUser.username}`
                  : ""}
            </p>
          </div>
        </Link>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : messages.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Say hello to start the conversation!
          </p>
        ) : (
          messages.map((msg) => {
            const mine = msg.sender_id === profile?.id;
            return (
              <div
                key={msg.id}
                className={cn(
                  "group flex items-end gap-2",
                  mine ? "justify-end" : "justify-start"
                )}
              >
                {mine && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMessage(msg.id)}
                    aria-label="Delete message"
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <div
                  className={cn(
                    "max-w-[78%] rounded-2xl px-3.5 py-2 text-sm",
                    mine
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-secondary text-secondary-foreground rounded-bl-sm"
                  )}
                >
                  {msg.message_type === "image" && msg.media_url && (
                    <img
                      src={msg.media_url}
                      alt="Attachment"
                      className="mb-1.5 max-h-64 rounded-xl object-cover"
                    />
                  )}
                  {msg.message_type === "video" && msg.media_url && (
                    <video
                      src={msg.media_url}
                      controls
                      className="mb-1.5 max-h-64 rounded-xl"
                    />
                  )}
                  {msg.message_type === "audio" && msg.media_url && (
                    <audio src={msg.media_url} controls className="mb-1 w-56" />
                  )}
                  {msg.content && (
                    <p className="whitespace-pre-wrap break-words">
                      {msg.content}
                    </p>
                  )}
                  <div
                    className={cn(
                      "mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70"
                    )}
                  >
                    <span>{formatRelativeTime(msg.created_at)}</span>
                    {mine &&
                      (msg.is_read ? (
                        <CheckCheck className="h-3 w-3" />
                      ) : (
                        <Check className="h-3 w-3" />
                      ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleTextSubmit}
        className="flex items-center gap-2 border-t border-border p-3"
      >
        <label className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
          <input
            type="file"
            accept="image/*,video/*,audio/*"
            className="sr-only"
            onChange={handleAttach}
            disabled={uploading}
          />
        </label>
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            emitTyping();
          }}
          placeholder="Write a message..."
        />
        <Button type="submit" size="icon" disabled={sending || !text.trim()}>
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>
    </div>
  );
}

