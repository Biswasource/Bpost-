import type { SupabaseClient } from "@supabase/supabase-js";
import type { PostMedia, PostWithDetails } from "@/types";

export async function fetchPostsWithDetails(
  supabase: SupabaseClient,
  options: {
    userId?: string;
    authorId?: string;
    postId?: string;
    postIds?: string[];
    limit?: number;
    offset?: number;
    mediaTypeFilter?: string;
  } = {}
): Promise<PostWithDetails[]> {
  const { userId, authorId, postId, postIds, limit = 15, offset = 0 } = options;

  let query = supabase
    .from("posts")
    .select(
      `
      id, user_id, content, post_type, visibility, location, created_at, updated_at,
      author:profiles!posts_user_id_fkey(id, username, display_name, avatar_url, is_private),
      media:post_media(id, post_id, media_type, media_url, cloudinary_public_id, thumbnail_url, width, height, duration, position, created_at),
      likes(user_id),
      comments(id),
      post_hashtags(hashtags(name))
    `
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (authorId) query = query.eq("user_id", authorId);
  if (postId) query = query.eq("id", postId);
  if (postIds) {
    if (postIds.length === 0) return [];
    query = query.in("id", postIds);
  }
  if (options.mediaTypeFilter && options.mediaTypeFilter !== "all") {
    query = query.eq("post_type", options.mediaTypeFilter);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  let bookmarkedIds = new Set<string>();
  if (userId) {
    const ids = data.map((p) => p.id);
    if (ids.length > 0) {
      const { data: bms } = await supabase
        .from("bookmarks")
        .select("post_id")
        .eq("user_id", userId)
        .in("post_id", ids);
      if (bms) {
        bookmarkedIds = new Set(bms.map((b) => b.post_id));
      }
    }
  }

  return data.map((row) => {
    const r = row as unknown as {
      id: string;
      user_id: string;
      content: string;
      post_type: PostWithDetails["post_type"];
      visibility: PostWithDetails["visibility"];
      location: string | null;
      created_at: string;
      updated_at: string;
      author: PostWithDetails["author"] | PostWithDetails["author"][];
      media: PostMedia[];
      likes: Array<{ user_id: string }>;
      comments: Array<{ id: string }>;
      post_hashtags: Array<{ hashtags: { name: string } | null }>;
    };

    const author = Array.isArray(r.author) ? r.author[0] : r.author;
    const sortedMedia = [...(r.media ?? [])].sort(
      (a, b) => a.position - b.position
    );
    const hashtags = (r.post_hashtags ?? [])
      .map((ph) => ph.hashtags?.name)
      .filter((name): name is string => Boolean(name));

    return {
      id: r.id,
      user_id: r.user_id,
      content: r.content,
      post_type: r.post_type,
      visibility: r.visibility,
      location: r.location,
      created_at: r.created_at,
      updated_at: r.updated_at,
      author,
      media: sortedMedia,
      likes_count: r.likes?.length ?? 0,
      comments_count: r.comments?.length ?? 0,
      is_liked: userId ? (r.likes ?? []).some((l) => l.user_id === userId) : false,
      is_bookmarked: bookmarkedIds.has(r.id),
      hashtags,
    };
  });
}

