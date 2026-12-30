# BPost — Modern Full-Stack Social Media Platform

Built with **Next.js (App Router, TypeScript)**, **Tailwind CSS v4**, **shadcn/ui (Radix UI)**, **Supabase** (Auth, PostgreSQL, RLS, Realtime), and **Cloudinary** (signed media uploads & optimization).

## 1. Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create your environment file:
   ```bash
   cp .env.example .env.local
   ```

3. Fill in `.env.local` with your Supabase and Cloudinary credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never exposed to client)
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET` (server-only, never exposed to client)

4. Run the development server:
   ```bash
   npm run dev
   ```

## 2. Database Setup (Supabase)

Run the SQL migration in:
`supabase/migrations/20261230000001_initial_schema.sql`

This creates all tables (`profiles`, `posts`, `post_media`, `likes`, `comments`, `comment_likes`, `follows`, `bookmarks`, `conversations`, `conversation_participants`, `messages`, `notifications`, `hashtags`, `post_hashtags`, `blocks`, `reports`), indexes, triggers, helper functions, Row Level Security (RLS) policies, and Realtime publications.

## 3. Supabase Auth Settings

- Enable **Email** auth provider.
- Enable **Email OTP** (6-digit code) in your Auth email templates so registration and OTP login work seamlessly.
- Add `http://localhost:3000/auth/callback` to **Redirect URLs**.

## 4. Available Routes

- Public: `/`, `/login`, `/register`, `/verify-otp`, `/forgot-password`, `/reset-password`
- App: `/home`, `/explore`, `/search`, `/create`, `/post/[postId]`, `/notifications`, `/messages`, `/messages/[conversationId]`, `/profile/[username]`, `/bookmarks`
- Settings: `/settings`, `/settings/profile`, `/settings/account`, `/settings/privacy`, `/settings/notifications`

