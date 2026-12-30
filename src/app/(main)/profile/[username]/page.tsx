"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Ban,
  Calendar,
  Flag,
  Link2,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Settings,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { PostWithDetails, Profile } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PostCard } from "@/components/posts/post-card";
import { PostSkeleton } from "@/components/posts/post-skeleton";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchPostsWithDetails } from "@/services/posts";
import { formatCount, getInitials } from "@/lib/utils";
import { useAppStore } from "@/store/use-app-store";

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const { profile: currentUser } = useAppStore();

  const [target, setTarget] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostWithDetails[]>([]);
  const [likedPosts, setLikedPosts] = useState<PostWithDetails[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [followListOpen, setFollowListOpen] = useState<
    "followers" | "following" | null
  >(null);
  const [followList, setFollowList] = useState<Profile[]>([]);

  const isOwner = Boolean(currentUser?.id && target?.id === currentUser.id);

  const loadProfile = useCallback(async () => {
    if (!isSupabaseConfigured() || !params.username) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data: user } = await supabase
      .from("profiles")
      .select("*")
      .eq("username", params.username)
      .maybeSingle();

    if (!user) {
      setTarget(null);
      setLoading(false);
      return;
    }

    setTarget(user);

    const [
      userPosts,
      { count: flwrs },
      { count: flwng },
    ] = await Promise.all([
      fetchPostsWithDetails(supabase, {
        userId: currentUser?.id,
        authorId: user.id,
        limit: 30,
      }),
      supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("following_id", user.id),
      supabase
        .from("follows")
        .select("*", { count: "exact", head: true })
        .eq("follower_id", user.id),
    ]);

    setPosts(userPosts);
    setFollowersCount(flwrs ?? 0);
    setFollowingCount(flwng ?? 0);

    if (currentUser?.id && currentUser.id !== user.id) {
      const [{ data: rel }, { data: blk }] = await Promise.all([
        supabase
          .from("follows")
          .select("id")
          .eq("follower_id", currentUser.id)
          .eq("following_id", user.id)
          .maybeSingle(),
        supabase
          .from("blocks")
          .select("id")
          .eq("blocker_id", currentUser.id)
          .eq("blocked_id", user.id)
          .maybeSingle(),
      ]);
      setIsFollowing(Boolean(rel));
      setIsBlocked(Boolean(blk));
    }

    if (currentUser?.id === user.id) {
      const { data: likes } = await supabase
        .from("likes")
        .select("post_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);
      const ids = (likes ?? []).map((l) => l.post_id);
      if (ids.length > 0) {
        const lp = await fetchPostsWithDetails(supabase, {
          userId: user.id,
          postIds: ids,
          limit: 30,
        });
        setLikedPosts(lp);
      } else {
        setLikedPosts([]);
      }
    }

    setLoading(false);
  }, [params.username, currentUser?.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleToggleFollow() {
    if (!currentUser?.id || !target?.id || !isSupabaseConfigured()) {
      toast.error("Please sign in to follow users");
      return;
    }
    const supabase = createClient();
    const next = !isFollowing;
    setIsFollowing(next);
    setFollowersCount((c) => Math.max(0, c + (next ? 1 : -1)));

    const { error } = next
      ? await supabase
          .from("follows")
          .insert({ follower_id: currentUser.id, following_id: target.id })
      : await supabase
          .from("follows")
          .delete()
          .eq("follower_id", currentUser.id)
          .eq("following_id", target.id);

    if (error) {
      setIsFollowing(!next);
      setFollowersCount((c) => Math.max(0, c + (next ? -1 : 1)));
      toast.error("Could not update follow status");
    }
  }

  async function handleMessage() {
    if (!currentUser?.id || !target?.id || !isSupabaseConfigured()) return;
    try {
      const supabase = createClient();
      const { data: convId, error } = await supabase.rpc(
        "get_or_create_conversation",
        { other_user_id: target.id }
      );
      if (error) throw error;
      router.push(`/messages/${convId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not open chat");
    }
  }

  async function handleToggleBlock() {
    if (!currentUser?.id || !target?.id || !isSupabaseConfigured()) return;
    const supabase = createClient();
    if (isBlocked) {
      await supabase
        .from("blocks")
        .delete()
        .eq("blocker_id", currentUser.id)
        .eq("blocked_id", target.id);
      setIsBlocked(false);
      toast.success("User unblocked");
    } else {
      await supabase
        .from("blocks")
        .insert({ blocker_id: currentUser.id, blocked_id: target.id });
      setIsBlocked(true);
      setIsFollowing(false);
      toast.success("User blocked");
    }
  }

  async function openFollowList(kind: "followers" | "following") {
    if (!target?.id || !isSupabaseConfigured()) return;
    setFollowListOpen(kind);
    const supabase = createClient();
    const { data } =
      kind === "followers"
        ? await supabase
            .from("follows")
            .select("profile:profiles!follows_follower_id_fkey(*)")
            .eq("following_id", target.id)
        : await supabase
            .from("follows")
            .select("profile:profiles!follows_following_id_fkey(*)")
            .eq("follower_id", target.id);

    const list = (data ?? [])
      .map((row) => {
        const p = (row as unknown as { profile: Profile | Profile[] }).profile;
        return Array.isArray(p) ? p[0] : p;
      })
      .filter(Boolean);
    setFollowList(list);
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("Profile link copied");
  }

  async function handleReportUser() {
    if (!currentUser?.id || !target?.id || reportReason.trim().length < 5) {
      toast.error("Please enter a brief reason");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("reports").insert({
      reporter_id: currentUser.id,
      target_type: "user",
      target_id: target.id,
      reason: reportReason.trim(),
    });
    if (error) {
      toast.error("Could not submit report");
    } else {
      setReportOpen(false);
      setReportReason("");
      toast.success("Report submitted");
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
        <PostSkeleton />
      </div>
    );
  }

  if (!target) {
    return (
      <Card>
        <CardContent className="py-14 text-center space-y-2">
          <p className="text-lg font-semibold">Profile not found</p>
          <p className="text-sm text-muted-foreground">
            @{params.username} doesn&apos;t exist yet
            {!isSupabaseConfigured() && " (connect Supabase to load profiles)"}.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <Avatar className="h-20 w-20 sm:h-24 sm:w-24">
                <AvatarImage src={target.avatar_url ?? undefined} />
                <AvatarFallback className="text-2xl">
                  {getInitials(target.display_name ?? target.username)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <h1 className="text-xl font-bold tracking-tight">
                  {target.display_name || target.username}
                </h1>
                <p className="text-sm text-muted-foreground">@{target.username}</p>
                {target.bio && (
                  <p className="max-w-md pt-1 text-sm whitespace-pre-wrap">
                    {target.bio}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Joined {format(new Date(target.created_at), "MMM yyyy")}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isOwner ? (
                <Button variant="outline" size="sm" asChild>
                  <Link href="/settings/profile">
                    <Settings className="h-4 w-4" />
                    Edit profile
                  </Link>
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant={isFollowing ? "secondary" : "default"}
                    onClick={handleToggleFollow}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="outline"
                    onClick={handleMessage}
                    aria-label="Message user"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </Button>
                </>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon-sm">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleCopyLink}>
                    <Link2 className="h-4 w-4" />
                    Copy profile link
                  </DropdownMenuItem>
                  {!isOwner && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={handleToggleBlock}>
                        <Ban className="h-4 w-4" />
                        {isBlocked ? "Unblock user" : "Block user"}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setReportOpen(true)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Flag className="h-4 w-4" />
                        Report user
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-6 border-t border-border pt-4 text-sm">
            <div>
              <span className="font-semibold tabular-nums">
                {formatCount(posts.length)}
              </span>{" "}
              <span className="text-muted-foreground">posts</span>
            </div>
            <button
              type="button"
              onClick={() => openFollowList("followers")}
              className="hover:underline cursor-pointer"
            >
              <span className="font-semibold tabular-nums">
                {formatCount(followersCount)}
              </span>{" "}
              <span className="text-muted-foreground">followers</span>
            </button>
            <button
              type="button"
              onClick={() => openFollowList("following")}
              className="hover:underline cursor-pointer"
            >
              <span className="font-semibold tabular-nums">
                {formatCount(followingCount)}
              </span>{" "}
              <span className="text-muted-foreground">following</span>
            </button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="posts">
        <TabsList>
          <TabsTrigger value="posts">Posts</TabsTrigger>
          {isOwner && <TabsTrigger value="likes">Liked (Private)</TabsTrigger>}
        </TabsList>

        <TabsContent value="posts" className="space-y-4">
          {posts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No posts yet.
              </CardContent>
            </Card>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onDeleted={(id) =>
                  setPosts((prev) => prev.filter((p) => p.id !== id))
                }
              />
            ))
          )}
        </TabsContent>

        {isOwner && (
          <TabsContent value="likes" className="space-y-4">
            {likedPosts.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  You haven&apos;t liked any posts yet.
                </CardContent>
              </Card>
            ) : (
              likedPosts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </TabsContent>
        )}
      </Tabs>

      {/* Followers / Following Dialog */}
      <Dialog
        open={followListOpen !== null}
        onOpenChange={(open) => !open && setFollowListOpen(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">{followListOpen}</DialogTitle>
          </DialogHeader>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {followList.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No users yet.
              </p>
            ) : (
              followList.map((u) => (
                <Link
                  key={u.id}
                  href={`/profile/${u.username}`}
                  onClick={() => setFollowListOpen(null)}
                  className="flex items-center gap-3 rounded-xl p-2 hover:bg-accent"
                >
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
                </Link>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Report User Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report @{target.username}</DialogTitle>
            <DialogDescription>
              Tell us why you are reporting this account.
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
            <Button variant="destructive" onClick={handleReportUser}>
              Submit report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

