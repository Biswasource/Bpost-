"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Hash, Loader2, Search as SearchIcon } from "lucide-react";
import type { PostWithDetails, Profile } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostCard } from "@/components/posts/post-card";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchPostsWithDetails } from "@/services/posts";
import { getInitials } from "@/lib/utils";
import { useAppStore } from "@/store/use-app-store";

function SearchInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQ = searchParams.get("q") ?? "";
  const { profile } = useAppStore();

  const [query, setQuery] = useState(initialQ);
  const [users, setUsers] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<PostWithDetails[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = initialQ.trim();
    if (!trimmed || !isSupabaseConfigured()) {
      setUsers([]);
      setPosts([]);
      setTags([]);
      return;
    }

    async function runSearch() {
      setLoading(true);
      const supabase = createClient();
      const term = trimmed.replace(/^#/, "");

      const [{ data: u }, { data: h }] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
          .limit(15),
        supabase
          .from("hashtags")
          .select("id, name")
          .ilike("name", `%${term.toLowerCase()}%`)
          .limit(15),
      ]);

      setUsers(u ?? []);
      setTags((h ?? []).map((t) => t.name));

      const matchedTagIds = (h ?? []).map((t) => t.id);
      let tagPostIds: string[] = [];
      if (matchedTagIds.length > 0) {
        const { data: ph } = await supabase
          .from("post_hashtags")
          .select("post_id")
          .in("hashtag_id", matchedTagIds);
        tagPostIds = (ph ?? []).map((r) => r.post_id);
      }

      const { data: textMatches } = await supabase
        .from("posts")
        .select("id")
        .ilike("content", `%${term}%`)
        .limit(20);

      const postIds = Array.from(
        new Set([...tagPostIds, ...(textMatches ?? []).map((p) => p.id)])
      );

      if (postIds.length > 0) {
        const hydrated = await fetchPostsWithDetails(supabase, {
          userId: profile?.id,
          postIds,
          limit: 20,
        });
        setPosts(hydrated);
      } else {
        setPosts([]);
      }
      setLoading(false);
    }

    runSearch();
  }, [initialQ, profile?.id]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Search</h1>
        <p className="text-sm text-muted-foreground">
          Find people, posts, and #hashtags
        </p>
      </div>

      <form onSubmit={handleSubmit} className="relative">
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search usernames, content, or #hashtags..."
          className="pl-10 h-11"
        />
      </form>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !initialQ ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Type a keyword or #hashtag above to search.
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="posts">
          <TabsList>
            <TabsTrigger value="posts">Posts ({posts.length})</TabsTrigger>
            <TabsTrigger value="users">Users ({users.length})</TabsTrigger>
            <TabsTrigger value="tags">Hashtags ({tags.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="posts" className="space-y-4">
            {posts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No matching posts.
              </p>
            ) : (
              posts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </TabsContent>

          <TabsContent value="users" className="space-y-2">
            {users.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No matching users.
              </p>
            ) : (
              users.map((u) => (
                <Link
                  key={u.id}
                  href={`/profile/${u.username}`}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:bg-accent/50"
                >
                  <Avatar>
                    <AvatarImage src={u.avatar_url ?? undefined} />
                    <AvatarFallback>
                      {getInitials(u.display_name ?? u.username)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-semibold">
                      {u.display_name || u.username}
                    </p>
                    <p className="text-xs text-muted-foreground">@{u.username}</p>
                  </div>
                </Link>
              ))
            )}
          </TabsContent>

          <TabsContent value="tags" className="space-y-2">
            {tags.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No matching hashtags.
              </p>
            ) : (
              tags.map((name) => (
                <Link
                  key={name}
                  href={`/search?q=${encodeURIComponent("#" + name)}`}
                  className="flex items-center gap-2 rounded-2xl border border-border bg-card p-3.5 text-sm font-medium hover:bg-accent/50"
                >
                  <Hash className="h-4 w-4 text-muted-foreground" />
                  {name}
                </Link>
              ))
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchInner />
    </Suspense>
  );
}

