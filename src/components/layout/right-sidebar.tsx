"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Hash, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getInitials } from "@/lib/utils";
import type { Profile } from "@/types";
import { useAppStore } from "@/store/use-app-store";

export function RightSidebar() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggested, setSuggested] = useState<Profile[]>([]);
  const [trendingTags, setTrendingTags] = useState<{ name: string; count: number }[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const { profile } = useAppStore();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    async function load() {
      const { data: users } = await supabase
        .from("profiles")
        .select("*")
        .not("username", "is", null)
        .limit(5);

      if (users) {
        setSuggested(users.filter((u) => u.id !== profile?.id).slice(0, 4));
      }

      if (profile?.id) {
        const { data: f } = await supabase
          .from("follows")
          .select("following_id")
          .eq("follower_id", profile.id);
        if (f) {
          setFollowingIds(new Set(f.map((row) => row.following_id)));
        }
      }

      const { data: tags } = await supabase
        .from("post_hashtags")
        .select("hashtags(name)")
        .limit(100);

      if (tags) {
        const counts = new Map<string, number>();
        for (const row of tags as unknown as Array<{ hashtags: { name: string } | null }>) {
          const name = row.hashtags?.name;
          if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
        }
        const sorted = Array.from(counts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6);
        setTrendingTags(sorted);
      }
    }

    load();
  }, [profile?.id]);

  async function toggleFollow(targetId: string) {
    if (!profile?.id || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const isFollowing = followingIds.has(targetId);

    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (isFollowing) next.delete(targetId);
      else next.add(targetId);
      return next;
    });

    if (isFollowing) {
      await supabase
        .from("follows")
        .delete()
        .eq("follower_id", profile.id)
        .eq("following_id", targetId);
    } else {
      await supabase
        .from("follows")
        .insert({ follower_id: profile.id, following_id: targetId });
    }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-80 shrink-0 flex-col gap-5 overflow-y-auto px-5 py-5 xl:flex">
      <form onSubmit={handleSearch} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people, posts, #tags"
          className="pl-9 bg-secondary/70 border-transparent focus-visible:bg-card focus-visible:border-border"
        />
      </form>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Suggested for you</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {suggested.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Connect Supabase to discover real creators here.
            </p>
          ) : (
            suggested.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between gap-2.5"
              >
                <Link
                  href={`/profile/${user.username}`}
                  className="flex min-w-0 items-center gap-2.5"
                >
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={user.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {getInitials(user.display_name ?? user.username)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium hover:underline">
                      {user.display_name || user.username}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{user.username}
                    </p>
                  </div>
                </Link>
                <Button
                  size="sm"
                  variant={followingIds.has(user.id) ? "secondary" : "default"}
                  onClick={() => toggleFollow(user.id)}
                  disabled={!profile?.id}
                >
                  {followingIds.has(user.id) ? "Following" : "Follow"}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Trending Hashtags</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {trendingTags.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Trending tags appear automatically as posts are published.
            </p>
          ) : (
            trendingTags.map((tag) => (
              <Link
                key={tag.name}
                href={`/search?q=${encodeURIComponent("#" + tag.name)}`}
                className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-accent"
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                  {tag.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {tag.count} {tag.count === 1 ? "post" : "posts"}
                </span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      <p className="px-1 text-xs text-muted-foreground">
        BPost · Modern Social Platform
      </p>
    </aside>
  );
}

