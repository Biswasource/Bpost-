"use client";

import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import type { PostWithDetails } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/components/posts/post-card";
import { PostSkeleton } from "@/components/posts/post-skeleton";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchPostsWithDetails } from "@/services/posts";
import { useAppStore } from "@/store/use-app-store";

export default function BookmarksPage() {
  const { profile } = useAppStore();
  const [filter, setFilter] = useState("all");
  const [posts, setPosts] = useState<PostWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured() || !profile?.id) {
      setLoading(false);
      return;
    }
    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data: bms } = await supabase
        .from("bookmarks")
        .select("post_id")
        .eq("user_id", profile!.id)
        .order("created_at", { ascending: false });

      const ids = (bms ?? []).map((b) => b.post_id);
      if (ids.length === 0) {
        setPosts([]);
        setLoading(false);
        return;
      }
      const data = await fetchPostsWithDetails(supabase, {
        userId: profile!.id,
        postIds: ids,
        mediaTypeFilter: filter,
        limit: 50,
      });
      setPosts(data);
      setLoading(false);
    }
    load();
  }, [profile?.id, filter, profile]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bookmarks</h1>
        <p className="text-sm text-muted-foreground">
          Posts you&apos;ve saved privately. Only you can see this list.
        </p>
      </div>

      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="image">Images</TabsTrigger>
          <TabsTrigger value="video">Videos</TabsTrigger>
          <TabsTrigger value="audio">Audio</TabsTrigger>
          <TabsTrigger value="text">Text</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <PostSkeleton />
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-2">
            <Bookmark className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">No saved posts yet</p>
            <p className="text-sm text-muted-foreground">
              Tap the bookmark icon on any post to save it here.
            </p>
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
            />
          ))}
        </div>
      )}
    </div>
  );
}

