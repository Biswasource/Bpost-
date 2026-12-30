"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { PostWithDetails } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PostCard } from "@/components/posts/post-card";
import { PostSkeleton } from "@/components/posts/post-skeleton";
import { CommentSection } from "@/components/comments/comment-section";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchPostsWithDetails } from "@/services/posts";
import { useAppStore } from "@/store/use-app-store";

export default function PostDetailPage() {
  const params = useParams<{ postId: string }>();
  const router = useRouter();
  const { profile } = useAppStore();
  const [post, setPost] = useState<PostWithDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured() || !params.postId) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    fetchPostsWithDetails(supabase, {
      userId: profile?.id,
      postId: params.postId,
      limit: 1,
    }).then((items) => {
      setPost(items[0] ?? null);
      setLoading(false);
    });
  }, [params.postId, profile?.id]);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => router.back()}>
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      {loading ? (
        <PostSkeleton />
      ) : !post ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Post not found or you don&apos;t have permission to view it.
          </CardContent>
        </Card>
      ) : (
        <>
          <PostCard
            post={post}
            onDeleted={() => router.push("/home")}
            onUpdated={(updated) => setPost(updated)}
          />
          <Card>
            <CardContent className="p-5">
              <CommentSection postId={post.id} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

