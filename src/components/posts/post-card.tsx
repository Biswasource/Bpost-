"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Flag,
  Heart,
  Link2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { PostWithDetails } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { MediaCarousel } from "@/components/posts/media-carousel";
import { cn, formatCount, formatRelativeTime, getInitials } from "@/lib/utils";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useAppStore } from "@/store/use-app-store";

export function PostCard({
  post,
  onDeleted,
  onUpdated,
}: {
  post: PostWithDetails;
  onDeleted?: (postId: string) => void;
  onUpdated?: (post: PostWithDetails) => void;
}) {
  const { profile } = useAppStore();
  const isOwner = profile?.id === post.user_id;

  const [liked, setLiked] = useState(post.is_liked);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [bookmarked, setBookmarked] = useState(post.is_bookmarked);
  const [content, setContent] = useState(post.content);

  const [editOpen, setEditOpen] = useState(false);
  const [editValue, setEditValue] = useState(post.content);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleToggleLike() {
    if (!isSupabaseConfigured() || !profile?.id) {
      toast.error("Please sign in to like posts");
      return;
    }
    const next = !liked;
    setLiked(next);
    setLikesCount((c) => Math.max(0, c + (next ? 1 : -1)));

    const supabase = createClient();
    const { error } = next
      ? await supabase
          .from("likes")
          .insert({ post_id: post.id, user_id: profile.id })
      : await supabase
          .from("likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", profile.id);

    if (error) {
      setLiked(!next);
      setLikesCount((c) => Math.max(0, c + (next ? -1 : 1)));
      toast.error("Could not update like");
    }
  }

  async function handleToggleBookmark() {
    if (!isSupabaseConfigured() || !profile?.id) {
      toast.error("Please sign in to bookmark posts");
      return;
    }
    const next = !bookmarked;
    setBookmarked(next);

    const supabase = createClient();
    const { error } = next
      ? await supabase
          .from("bookmarks")
          .insert({ post_id: post.id, user_id: profile.id })
      : await supabase
          .from("bookmarks")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", profile.id);

    if (error) {
      setBookmarked(!next);
      toast.error("Could not update bookmark");
    } else {
      toast.success(next ? "Saved to bookmarks" : "Removed from bookmarks");
    }
  }

  async function handleShare() {
    const url = `${window.location.origin}/post/${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Post link copied");
    } catch {
      toast.error("Could not copy link");
    }
  }

  async function handleSaveEdit() {
    if (!isOwner || !isSupabaseConfigured()) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("posts")
        .update({ content: editValue.trim() })
        .eq("id", post.id)
        .eq("user_id", profile!.id);
      if (error) throw error;
      setContent(editValue.trim());
      setEditOpen(false);
      toast.success("Post updated");
      onUpdated?.({ ...post, content: editValue.trim() });
    } catch {
      toast.error("Could not update post");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!isOwner || !isSupabaseConfigured()) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id)
        .eq("user_id", profile!.id);
      if (error) throw error;
      toast.success("Post deleted");
      onDeleted?.(post.id);
    } catch {
      toast.error("Could not delete post");
    } finally {
      setBusy(false);
    }
  }

  async function handleReport() {
    if (!profile?.id || !isSupabaseConfigured() || reportReason.trim().length < 5) {
      toast.error("Please enter at least 5 characters");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("reports").insert({
        reporter_id: profile.id,
        target_type: "post",
        target_id: post.id,
        reason: reportReason.trim(),
      });
      if (error) throw error;
      setReportOpen(false);
      setReportReason("");
      toast.success("Report submitted. Thank you.");
    } catch {
      toast.error("Could not submit report");
    } finally {
      setBusy(false);
    }
  }

  const authorHandle = post.author?.username || "user";
  const authorName = post.author?.display_name || authorHandle;

  return (
    <Card className="overflow-hidden transition-colors">
      <div className="p-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/profile/${authorHandle}`}
            className="flex min-w-0 items-center gap-3"
          >
            <Avatar className="h-10 w-10">
              <AvatarImage src={post.author?.avatar_url ?? undefined} />
              <AvatarFallback>{getInitials(authorName)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold hover:underline">
                {authorName}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="truncate">@{authorHandle}</span>
                <span>·</span>
                <time dateTime={post.created_at}>
                  {formatRelativeTime(post.created_at)}
                </time>
                {post.location && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 truncate">
                      <MapPin className="h-3 w-3" />
                      {post.location}
                    </span>
                  </>
                )}
              </div>
            </div>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Post options">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleShare}>
                <Link2 className="h-4 w-4" />
                Copy link
              </DropdownMenuItem>
              {isOwner ? (
                <>
                  <DropdownMenuItem
                    onClick={() => {
                      setEditValue(content);
                      setEditOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit post
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleDelete}
                    disabled={busy}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete post
                  </DropdownMenuItem>
                </>
              ) : (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setReportOpen(true)}>
                    <Flag className="h-4 w-4" />
                    Report post
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {content && (
          <Link href={`/post/${post.id}`} className="mt-3 block">
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground">
              {content}
            </p>
          </Link>
        )}

        {post.hashtags && post.hashtags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {post.hashtags.map((tag) => (
              <Link
                key={tag}
                href={`/search?q=${encodeURIComponent("#" + tag)}`}
                className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
      </div>

      {post.media && post.media.length > 0 && (
        <div className="px-5 pb-3">
          <MediaCarousel media={post.media} />
        </div>
      )}

      <div className="flex items-center justify-between border-t border-border/60 px-3 py-2">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggleLike}
            className={cn(
              "gap-1.5 px-2.5",
              liked && "text-rose-500 hover:text-rose-600"
            )}
          >
            <Heart
              className="h-4 w-4"
              fill={liked ? "currentColor" : "none"}
            />
            <span className="text-xs tabular-nums">
              {formatCount(likesCount)}
            </span>
          </Button>

          <Button variant="ghost" size="sm" asChild className="gap-1.5 px-2.5">
            <Link href={`/post/${post.id}`}>
              <MessageCircle className="h-4 w-4" />
              <span className="text-xs tabular-nums">
                {formatCount(post.comments_count)}
              </span>
            </Link>
          </Button>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleShare}
            aria-label="Share post"
          >
            <Share2 className="h-4 w-4" />
          </Button>
        </div>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleToggleBookmark}
          aria-label={bookmarked ? "Remove bookmark" : "Bookmark post"}
          className={cn(bookmarked && "text-foreground")}
        >
          <Bookmark
            className="h-4 w-4"
            fill={bookmarked ? "currentColor" : "none"}
          />
        </Button>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit post</DialogTitle>
            <DialogDescription>Update the text of your post.</DialogDescription>
          </DialogHeader>
          <Textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            rows={5}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={busy}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report post</DialogTitle>
            <DialogDescription>
              Let us know why this post violates community guidelines.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe the issue..."
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReport} disabled={busy}>
              Submit report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

