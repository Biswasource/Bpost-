"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, Play } from "lucide-react";
import type { PostWithDetails } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/components/posts/post-card";
import { PostSkeleton } from "@/components/posts/post-skeleton";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchPostsWithDetails } from "@/services/posts";
import { useAppStore } from "@/store/use-app-store";

export default function ExplorePage() {
  const { profile } = useAppStore();
  const [tab, setTab] = useState("all");
  const [posts, setPosts] = useState<PostWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    fetchPostsWithDetails(supabase, {
      userId: profile?.id,
      mediaTypeFilter: tab === "grid" ? "all" : tab,
      limit: 30,
    }).then((items) => {
      setPosts(items);
      setLoading(false);
    });
  }, [tab, profile?.id]);

  const mediaPosts = posts.filter((p) => p.media && p.media.length > 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Explore</h1>
        <p className="text-sm text-muted-foreground">
          Discover trending posts, videos, and new creators
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">Recent</TabsTrigger>
          <TabsTrigger value="grid">Media Grid</TabsTrigger>
          <TabsTrigger value="video">Videos</TabsTrigger>
          <TabsTrigger value="image">Images</TabsTrigger>
          <TabsTrigger value="audio">Audio</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <PostSkeleton />
      ) : tab === "grid" ? (
        mediaPosts.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No media posts to display yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {mediaPosts.map((post) => {
              const first = post.media[0];
              return (
                <Link
                  key={post.id}
                  href={`/post/${post.id}`}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted"
                >
                  {first.media_type === "image" ? (
                    <img
                      src={first.media_url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : first.media_type === "video" ? (
                    <>
                      <img
                        src={first.thumbnail_url ?? ""}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </span>
                    </>
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                      Audio Post
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-2">
            <Compass className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">Nothing to explore yet</p>
            <p className="text-sm text-muted-foreground">
              Public posts will appear here as the community grows.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}

