-- =============================================================================
-- BPost Social Media Platform - Initial Database Schema
-- Compatible with Supabase Postgres 15+
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. UTILITY FUNCTIONS
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. TABLES
-- -----------------------------------------------------------------------------

-- Profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  avatar_public_id text,
  bio text default '',
  website text,
  is_private boolean not null default false,
  profile_completed boolean not null default false,
  notify_likes boolean not null default true,
  notify_comments boolean not null default true,
  notify_follows boolean not null default true,
  notify_messages boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (
    username is null or (username ~ '^[a-z0-9_]{3,24}$')
  )
);

-- Blocks (privacy & moderation)
create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocks_unique unique (blocker_id, blocked_id),
  constraint blocks_no_self check (blocker_id <> blocked_id)
);

-- Reports (posts or users)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'user', 'comment')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

-- Posts
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  content text not null default '',
  post_type text not null default 'text' check (post_type in ('text', 'image', 'video', 'audio', 'mixed')),
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Post Media (Cloudinary metadata only, no binaries)
create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video', 'audio')),
  media_url text not null,
  cloudinary_public_id text not null,
  thumbnail_url text,
  width integer,
  height integer,
  duration numeric,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- Post Likes
create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint likes_unique unique (user_id, post_id)
);

-- Comments (supports nested replies)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  parent_comment_id uuid references public.comments (id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0 and char_length(content) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Comment Likes
create table if not exists public.comment_likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint comment_likes_unique unique (comment_id, user_id)
);

-- Follows
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint follows_unique unique (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);

-- Bookmarks (private to owner)
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint bookmarks_unique unique (user_id, post_id)
);

-- Conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Conversation Participants
create table if not exists public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint conversation_participants_unique unique (conversation_id, user_id)
);

-- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  reply_to_id uuid references public.messages (id) on delete set null,
  shared_post_id uuid references public.posts (id) on delete set null,
  message_type text not null default 'text' check (message_type in ('text', 'image', 'video', 'audio', 'post')),
  content text not null default '',
  media_url text,
  cloudinary_public_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('like', 'comment', 'reply', 'follow', 'message', 'comment_like')),
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Hashtags
create table if not exists public.hashtags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name ~ '^[a-z0-9_]{1,50}$'),
  created_at timestamptz not null default now()
);

-- Post <-> Hashtags join table
create table if not exists public.post_hashtags (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  hashtag_id uuid not null references public.hashtags (id) on delete cascade,
  constraint post_hashtags_unique unique (post_id, hashtag_id)
);

-- -----------------------------------------------------------------------------
-- 3. INDEXES
-- -----------------------------------------------------------------------------
create index if not exists idx_profiles_username on public.profiles (username);
create index if not exists idx_posts_user_id on public.posts (user_id);
create index if not exists idx_posts_created_at on public.posts (created_at desc);
create index if not exists idx_posts_type on public.posts (post_type);
create index if not exists idx_post_media_post_id on public.post_media (post_id, position);
create index if not exists idx_likes_post_id on public.likes (post_id);
create index if not exists idx_likes_user_id on public.likes (user_id);
create index if not exists idx_comments_post_id on public.comments (post_id, created_at desc);
create index if not exists idx_comments_parent_id on public.comments (parent_comment_id);
create index if not exists idx_comment_likes_comment_id on public.comment_likes (comment_id);
create index if not exists idx_follows_follower_id on public.follows (follower_id);
create index if not exists idx_follows_following_id on public.follows (following_id);
create index if not exists idx_bookmarks_user_id on public.bookmarks (user_id, created_at desc);
create index if not exists idx_bookmarks_post_id on public.bookmarks (post_id);
create index if not exists idx_conv_participants_user on public.conversation_participants (user_id);
create index if not exists idx_conv_participants_conv on public.conversation_participants (conversation_id);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at desc);
create index if not exists idx_messages_sender_id on public.messages (sender_id);
create index if not exists idx_messages_unread on public.messages (conversation_id, is_read) where is_read = false;
create index if not exists idx_notifications_recipient on public.notifications (recipient_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications (recipient_id, is_read) where is_read = false;
create index if not exists idx_post_hashtags_hashtag on public.post_hashtags (hashtag_id);
create index if not exists idx_post_hashtags_post on public.post_hashtags (post_id);
create index if not exists idx_blocks_blocker on public.blocks (blocker_id);
create index if not exists idx_blocks_blocked on public.blocks (blocked_id);

-- -----------------------------------------------------------------------------
-- 4. TRIGGERS
-- -----------------------------------------------------------------------------
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_comments_updated_at on public.comments;
create trigger trg_comments_updated_at
  before update on public.comments
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.handle_updated_at();

-- Automatically create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, profile_completed)
  values (new.id, split_part(coalesce(new.email, 'user'), '@', 1), false)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Touch conversation updated_at when a message arrives
create or replace function public.handle_new_message_touch_conversation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  update public.conversations
  set updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_messages_touch_conversation on public.messages;
create trigger trg_messages_touch_conversation
  after insert on public.messages
  for each row execute function public.handle_new_message_touch_conversation();

-- Auto-create notifications on likes, comments, follows, and messages
create or replace function public.notify_on_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  post_owner uuid;
  wants_notify boolean;
begin
  select p.user_id, pr.notify_likes into post_owner, wants_notify
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  where p.id = new.post_id;

  if post_owner is not null and post_owner <> new.user_id and coalesce(wants_notify, true) then
    insert into public.notifications (recipient_id, actor_id, type, post_id)
    values (post_owner, new.user_id, 'like', new.post_id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_like on public.likes;
create trigger trg_notify_like
  after insert on public.likes
  for each row execute function public.notify_on_like();

create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_user uuid;
  wants_notify boolean;
begin
  if new.parent_comment_id is not null then
    select c.user_id, pr.notify_comments into target_user, wants_notify
    from public.comments c
    join public.profiles pr on pr.id = c.user_id
    where c.id = new.parent_comment_id;

    if target_user is not null and target_user <> new.user_id and coalesce(wants_notify, true) then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id)
      values (target_user, new.user_id, 'reply', new.post_id, new.id);
    end if;
  else
    select p.user_id, pr.notify_comments into target_user, wants_notify
    from public.posts p
    join public.profiles pr on pr.id = p.user_id
    where p.id = new.post_id;

    if target_user is not null and target_user <> new.user_id and coalesce(wants_notify, true) then
      insert into public.notifications (recipient_id, actor_id, type, post_id, comment_id)
      values (target_user, new.user_id, 'comment', new.post_id, new.id);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_comment on public.comments;
create trigger trg_notify_comment
  after insert on public.comments
  for each row execute function public.notify_on_comment();

create or replace function public.notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  wants_notify boolean;
begin
  select notify_follows into wants_notify
  from public.profiles
  where id = new.following_id;

  if new.following_id <> new.follower_id and coalesce(wants_notify, true) then
    insert into public.notifications (recipient_id, actor_id, type)
    values (new.following_id, new.follower_id, 'follow');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_follow on public.follows;
create trigger trg_notify_follow
  after insert on public.follows
  for each row execute function public.notify_on_follow();

create or replace function public.notify_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (recipient_id, actor_id, type, conversation_id)
  select cp.user_id, new.sender_id, 'message', new.conversation_id
  from public.conversation_participants cp
  join public.profiles pr on pr.id = cp.user_id
  where cp.conversation_id = new.conversation_id
    and cp.user_id <> new.sender_id
    and coalesce(pr.notify_messages, true);
  return new;
end;
$$;

drop trigger if exists trg_notify_message on public.messages;
create trigger trg_notify_message
  after insert on public.messages
  for each row execute function public.notify_on_message();

-- Helper: check if two users have blocked each other
create or replace function public.is_blocked_between(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = user_a and blocked_id = user_b)
       or (blocker_id = user_b and blocked_id = user_a)
  );
$$;

-- Helper: check if current user is a participant in a conversation
create or replace function public.is_conversation_participant(conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = conv_id
      and user_id = (select auth.uid())
  );
$$;

-- Helper: find or create a 1:1 conversation between current user and target user
create or replace function public.get_or_create_conversation(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_uid uuid := (select auth.uid());
  existing_conv_id uuid;
  new_conv_id uuid;
begin
  if current_uid is null then
    raise exception 'Not authenticated';
  end if;
  if other_user_id = current_uid then
    raise exception 'Cannot start a conversation with yourself';
  end if;
  if public.is_blocked_between(current_uid, other_user_id) then
    raise exception 'Cannot message this user';
  end if;

  select cp1.conversation_id into existing_conv_id
  from public.conversation_participants cp1
  join public.conversation_participants cp2
    on cp1.conversation_id = cp2.conversation_id
  where cp1.user_id = current_uid
    and cp2.user_id = other_user_id
  limit 1;

  if existing_conv_id is not null then
    return existing_conv_id;
  end if;

  insert into public.conversations default values returning id into new_conv_id;

  insert into public.conversation_participants (conversation_id, user_id)
  values (new_conv_id, current_uid), (new_conv_id, other_user_id);

  return new_conv_id;
end;
$$;

-- Restrict EXECUTE on trigger functions from direct RPC calls
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.notify_on_like() from anon, authenticated;
revoke execute on function public.notify_on_comment() from anon, authenticated;
revoke execute on function public.notify_on_follow() from anon, authenticated;
revoke execute on function public.notify_on_message() from anon, authenticated;
revoke execute on function public.get_or_create_conversation(uuid) from anon;
grant execute on function public.get_or_create_conversation(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.follows enable row level security;
alter table public.bookmarks enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.hashtags enable row level security;
alter table public.post_hashtags enable row level security;

-- Profiles
create policy "profiles_select_public" on public.profiles
  for select to anon, authenticated
  using (true);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Blocks
create policy "blocks_select_own" on public.blocks
  for select to authenticated
  using ((select auth.uid()) = blocker_id);

create policy "blocks_insert_own" on public.blocks
  for insert to authenticated
  with check ((select auth.uid()) = blocker_id and blocker_id <> blocked_id);

create policy "blocks_delete_own" on public.blocks
  for delete to authenticated
  using ((select auth.uid()) = blocker_id);

-- Reports
create policy "reports_insert_own" on public.reports
  for insert to authenticated
  with check ((select auth.uid()) = reporter_id);

create policy "reports_select_own" on public.reports
  for select to authenticated
  using ((select auth.uid()) = reporter_id);

-- Posts (respect visibility, private accounts, and blocks)
create policy "posts_select_visible" on public.posts
  for select to anon, authenticated
  using (
    (
      visibility = 'public'
      and exists (
        select 1 from public.profiles pr
        where pr.id = posts.user_id and pr.is_private = false
      )
      and not public.is_blocked_between(coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid), posts.user_id)
    )
    or posts.user_id = (select auth.uid())
    or (
      (select auth.uid()) is not null
      and visibility in ('public', 'followers')
      and not public.is_blocked_between((select auth.uid()), posts.user_id)
      and exists (
        select 1 from public.follows f
        where f.follower_id = (select auth.uid())
          and f.following_id = posts.user_id
      )
    )
  );

create policy "posts_insert_own" on public.posts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "posts_update_own" on public.posts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "posts_delete_own" on public.posts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Post Media (inherits post visibility via EXISTS)
create policy "post_media_select_visible" on public.post_media
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p where p.id = post_media.post_id
    )
  );

create policy "post_media_insert_own" on public.post_media
  for insert to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_media.post_id
        and p.user_id = (select auth.uid())
    )
  );

create policy "post_media_delete_own" on public.post_media
  for delete to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_media.post_id
        and p.user_id = (select auth.uid())
    )
  );

-- Likes
create policy "likes_select_visible" on public.likes
  for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.posts p where p.id = likes.post_id
    )
  );

create policy "likes_insert_own" on public.likes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "likes_delete_own" on public.likes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Comments
create policy "comments_select_visible" on public.comments
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p where p.id = comments.post_id
    )
  );

create policy "comments_insert_own" on public.comments
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.posts p where p.id = comments.post_id
    )
  );

create policy "comments_update_own" on public.comments
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "comments_delete_own" on public.comments
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Comment Likes
create policy "comment_likes_select_visible" on public.comment_likes
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.comments c where c.id = comment_likes.comment_id
    )
  );

create policy "comment_likes_insert_own" on public.comment_likes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "comment_likes_delete_own" on public.comment_likes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Follows
create policy "follows_select_all" on public.follows
  for select to anon, authenticated
  using (true);

create policy "follows_insert_own" on public.follows
  for insert to authenticated
  with check (
    (select auth.uid()) = follower_id
    and follower_id <> following_id
    and not public.is_blocked_between((select auth.uid()), following_id)
  );

create policy "follows_delete_own" on public.follows
  for delete to authenticated
  using ((select auth.uid()) = follower_id);

-- Bookmarks (strictly private to owner)
create policy "bookmarks_select_own" on public.bookmarks
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "bookmarks_insert_own" on public.bookmarks
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "bookmarks_delete_own" on public.bookmarks
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Conversations (participants only)
create policy "conversations_select_participant" on public.conversations
  for select to authenticated
  using (public.is_conversation_participant(id));

create policy "conversations_update_participant" on public.conversations
  for update to authenticated
  using (public.is_conversation_participant(id))
  with check (public.is_conversation_participant(id));

-- Conversation Participants
create policy "conv_participants_select_participant" on public.conversation_participants
  for select to authenticated
  using (public.is_conversation_participant(conversation_id));

-- Messages (participants only)
create policy "messages_select_participant" on public.messages
  for select to authenticated
  using (public.is_conversation_participant(conversation_id));

create policy "messages_insert_sender" on public.messages
  for insert to authenticated
  with check (
    (select auth.uid()) = sender_id
    and public.is_conversation_participant(conversation_id)
  );

create policy "messages_update_read" on public.messages
  for update to authenticated
  using (public.is_conversation_participant(conversation_id))
  with check (public.is_conversation_participant(conversation_id));

create policy "messages_delete_own" on public.messages
  for delete to authenticated
  using ((select auth.uid()) = sender_id);

-- Notifications (recipient only)
create policy "notifications_select_recipient" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = recipient_id);

create policy "notifications_update_recipient" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

create policy "notifications_delete_recipient" on public.notifications
  for delete to authenticated
  using ((select auth.uid()) = recipient_id);

-- Hashtags
create policy "hashtags_select_all" on public.hashtags
  for select to anon, authenticated
  using (true);

create policy "hashtags_insert_authenticated" on public.hashtags
  for insert to authenticated
  with check (true);

-- Post Hashtags
create policy "post_hashtags_select_all" on public.post_hashtags
  for select to anon, authenticated
  using (true);

create policy "post_hashtags_insert_own_post" on public.post_hashtags
  for insert to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_hashtags.post_id
        and p.user_id = (select auth.uid())
    )
  );

create policy "post_hashtags_delete_own_post" on public.post_hashtags
  for delete to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_hashtags.post_id
        and p.user_id = (select auth.uid())
    )
  );

-- -----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION
-- -----------------------------------------------------------------------------
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.likes;
alter publication supabase_realtime add table public.comments;

