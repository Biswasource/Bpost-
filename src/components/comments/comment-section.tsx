"use client";

import { useCallback, useEffect, useState } from "react";
import { Heart, Loader2, Reply, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import type { CommentWithAuthor } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatRelativeTime, getInitials } from "@/lib/utils";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAppStore } from "@/store/use-app-store";

export function CommentSection({ postId }: { postId: string }) {
  const { profile } = useAppStore();
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<CommentWithAuthor | null>(null);
  const [sortBy, setSortBy] = useState<"newest" | "relevant">("newest");
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data } = await supabase
      .from("comments")
      .select(
        `
        id, post_id, user_id, parent_comment_id, content, created_at, updated_at,
        author:profiles!comments_user_id_fkey(id, username, display_name, avatar_url),
        comment_likes(user_id)
      `
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: false });

    if (data) {
      const flat: CommentWithAuthor[] = data.map((row) => {
        const r = row as unknown as {
          id: string;
          post_id: string;
          user_id: string;
          parent_comment_id: string | null;
          content: string;
          created_at: string;
          updated_at: string;
          author: CommentWithAuthor["author"] | CommentWithAuthor["author"][];
          comment_likes: Array<{ user_id: string }>;
        };
        return {
          id: r.id,
          post_id: r.post_id,
          user_id: r.user_id,
          parent_comment_id: r.parent_comment_id,
          content: r.content,
          created_at: r.created_at,
          updated_at: r.updated_at,
          author: Array.isArray(r.author) ? r.author[0] : r.author,
          likes_count: r.comment_likes?.length ?? 0,
          is_liked: profile?.id
            ? (r.comment_likes ?? []).some((l) => l.user_id === profile.id)
            : false,
          replies: [],
        };
      });

      const byId = new Map(flat.map((c) => [c.id, c]));
      const roots: CommentWithAuthor[] = [];
      for (const c of flat) {
        if (c.parent_comment_id && byId.has(c.parent_comment_id)) {
          byId.get(c.parent_comment_id)!.replies!.unshift(c);
        } else {
          roots.push(c);
        }
      }
      if (sortBy === "relevant") {
        roots.sort((a, b) => b.likes_count - a.likes_count);
      }
      setComments(roots);
    }
    setLoading(false);
  }, [postId, profile?.id, sortBy]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!profile?.id || !isSupabaseConfigured()) {
      toast.error("Please sign in to comment");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("comments").insert({
        post_id: postId,
        user_id: profile.id,
        parent_comment_id: replyTo?.id ?? null,
        content: trimmed,
      });
      if (error) throw error;
      setText("");
      setReplyTo(null);
      await loadComments();
    } catch {
      toast.error("Could not post comment");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLikeComment(comment: CommentWithAuthor) {
    if (!profile?.id || !isSupabaseConfigured()) return;
    const supabase = createClient();
    if (comment.is_liked) {
      await supabase
        .from("comment_likes")
        .delete()
        .eq("comment_id", comment.id)
        .eq("user_id", profile.id);
    } else {
      await supabase
        .from("comment_likes")
        .insert({ comment_id: comment.id, user_id: profile.id });
    }
    loadComments();
  }

  async function handleDelete(commentId: string) {
    if (!profile?.id || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", profile.id);
    if (error) {
      toast.error("Could not delete comment");
    } else {
      toast.success("Comment deleted");
      loadComments();
    }
  }

  function renderComment(comment: CommentWithAuthor, isReply = false) {
    return (
      <div key={comment.id} className={cn("flex gap-3", isReply && "ml-10 mt-3")}>
        <Link href={`/profile/${comment.author?.username || "user"}`}>
          <Avatar className={isReply ? "h-7 w-7" : "h-8 w-8"}>
            <AvatarImage src={comment.author?.avatar_url ?? undefined} />
            <AvatarFallback>
              {getInitials(
                comment.author?.display_name ?? comment.author?.username
              )}
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="rounded-2xl bg-secondary/60 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Link
                href={`/profile/${comment.author?.username || "user"}`}
                className="text-xs font-semibold hover:underline"
              >
                {comment.author?.display_name || comment.author?.username}
              </Link>
              <span className="text-[11px] text-muted-foreground">
                {formatRelativeTime(comment.created_at)}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm">{comment.content}</p>
          </div>
          <div className="mt-1 flex items-center gap-3 px-1">
            <button
              type="button"
              onClick={() => handleLikeComment(comment)}
              className={cn(
                "inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer",
                comment.is_liked && "text-rose-500"
              )}
            >
              <Heart
                className="h-3.5 w-3.5"
                fill={comment.is_liked ? "currentColor" : "none"}
              />
              {comment.likes_count > 0 && comment.likes_count}
            </button>
            {!isReply && (
              <button
                type="button"
                onClick={() => setReplyTo(comment)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <Reply className="h-3.5 w-3.5" /> Reply
              </button>
            )}
            {profile?.id === comment.user_id && (
              <button
                type="button"
                onClick={() => handleDelete(comment.id)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
          {comment.replies?.map((reply) => renderComment(reply, true))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Comments</h3>
        <div className="flex gap-1">
          {(["newest", "relevant"] as const).map((mode) => (
            <Button
              key={mode}
              size="sm"
              variant={sortBy === mode ? "secondary" : "ghost"}
              onClick={() => setSortBy(mode)}
              className="capitalize text-xs h-7"
            >
              {mode}
            </Button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2">
        {replyTo && (
          <div className="flex items-center justify-between rounded-lg bg-secondary/70 px-3 py-1.5 text-xs">
            <span>
              Replying to{" "}
              <strong>@{replyTo.author?.username || "user"}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              replyTo ? "Write a reply..." : "Write a thoughtful comment..."
            }
          />
          <Button type="submit" size="icon" disabled={submitting || !text.trim()}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
      </form>

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : comments.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No comments yet. Be the first to join the conversation!
        </p>
      ) : (
        <div className="space-y-4">{comments.map((c) => renderComment(c))}</div>
      )}
    </div>
  );
}

