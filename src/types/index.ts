export type PostType = "text" | "image" | "video" | "audio" | "mixed";
export type PostVisibility = "public" | "followers" | "private";
export type MediaType = "image" | "video" | "audio";
export type MessageType = "text" | "image" | "video" | "audio" | "post";
export type NotificationType =
  | "like"
  | "comment"
  | "reply"
  | "follow"
  | "message"
  | "comment_like";

export interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  avatar_public_id: string | null;
  bio: string | null;
  website: string | null;
  is_private: boolean;
  profile_completed: boolean;
  notify_likes: boolean;
  notify_comments: boolean;
  notify_follows: boolean;
  notify_messages: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileWithCounts extends Profile {
  posts_count: number;
  followers_count: number;
  following_count: number;
  is_following?: boolean;
  is_blocked?: boolean;
}

export interface PostMedia {
  id: string;
  post_id: string;
  media_type: MediaType;
  media_url: string;
  cloudinary_public_id: string;
  thumbnail_url: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  position: number;
  created_at: string;
}

export interface PostWithDetails {
  id: string;
  user_id: string;
  content: string;
  post_type: PostType;
  visibility: PostVisibility;
  location: string | null;
  created_at: string;
  updated_at: string;
  author: Pick<Profile, "id" | "username" | "display_name" | "avatar_url" | "is_private">;
  media: PostMedia[];
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  is_bookmarked: boolean;
  hashtags: string[];
}

export interface CommentWithAuthor {
  id: string;
  post_id: string;
  user_id: string;
  parent_comment_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  likes_count: number;
  is_liked: boolean;
  replies?: CommentWithAuthor[];
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  reply_to_id: string | null;
  shared_post_id: string | null;
  message_type: MessageType;
  content: string;
  media_url: string | null;
  cloudinary_public_id: string | null;
  is_read: boolean;
  created_at: string;
  sender?: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
}

export interface ConversationPreview {
  id: string;
  updated_at: string;
  other_user: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  last_message: Message | null;
  unread_count: number;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  actor_id: string;
  type: NotificationType;
  post_id: string | null;
  comment_id: string | null;
  conversation_id: string | null;
  is_read: boolean;
  created_at: string;
  actor: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
}

export interface UploadedMediaDraft {
  id: string;
  media_type: MediaType;
  media_url: string;
  cloudinary_public_id: string;
  thumbnail_url?: string | null;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
  position: number;
}

