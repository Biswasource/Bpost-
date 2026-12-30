"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PlusSquare, RefreshCw } from "lucide-react";
import type { PostWithDetails } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PostCard } from "@/components/posts/post-card";
import { PostSkeleton } from "@/components/posts/post-skeleton";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchPostsWithDetails } from "@/services/posts";
import { useAppStore } from "@/store/use-app-store";

const PAGE_SIZE = 10;

export default function HomeFeedPage() {
  const { profile } = useAppStore();
  const [posts, setPosts] = useState<PostWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(
    async (offset = 0, append = false) => {
      if (!isSupabaseConfigured()) {
        setLoading(false);
        setHasMore(false);
        return;
      }
      try {
        setError(null);
        const supabase = createClient();
        const data = await fetchPostsWithDetails(supabase, {
          userId: profile?.id,
          limit: PAGE_SIZE,
          offset,
        });
        setPosts((prev) => (append ? [...prev, ...data] : data));
        setHasMore(data.length === PAGE_SIZE);
      } catch {
        setError("Failed to load feed. Please try again.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [profile?.id]
  );

  useEffect(() => {
    loadFeed(0, false);
  }, [loadFeed]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Home</h1>
          <p className="text-sm text-muted-foreground">
            Latest posts from people you follow and the community
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              setLoading(true);
              loadFeed(0, false);
            }}
            aria-label="Refresh feed"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button asChild size="sm">
            <Link href="/create">
              <PlusSquare className="h-4 w-4" />
              Post
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <PostSkeleton />
          <PostSkeleton />
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => loadFeed(0, false)}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-lg font-semibold">Your feed is quiet</p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              {isSupabaseConfigured()
                ? "Follow creators on Explore or publish your very first post."
                : "Once you connect Supabase and Cloudinary in .env.local, real posts will appear here."}
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button asChild>
                <Link href="/create">Create post</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/explore">Explore</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onDeleted={(id) =>
                setPosts((prev) => prev.filter((p) => p.id !== id))
              }
              onUpdated={(updated) =>
                setPosts((prev) =>
                  prev.map((p) => (p.id === updated.id ? updated : p))
                )
              }
            />
          ))}

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                disabled={loadingMore}
                onClick={() => {
                  setLoadingMore(true);
                  loadFeed(posts.length, true);
                }}
              >
                {loadingMore ? "Loading..." : "Load more posts"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

