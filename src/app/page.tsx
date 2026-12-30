import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Image as ImageIcon, MessageCircle, ShieldCheck, Video } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function LandingPage() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) redirect("/home");
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <BrandLogo href="/" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" asChild>
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-16 sm:pt-24">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground">
            Powered by Next.js · Supabase · Cloudinary
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            A calmer, faster place to share what matters.
          </h1>
          <p className="mt-5 text-base text-muted-foreground sm:text-lg">
            BPost brings together short posts, crisp photo carousels, videos, audio clips, and real-time messaging in one clean social workspace.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" asChild className="w-full sm:w-auto">
              <Link href="/register">
                Create account <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
              <Link href="/home">Preview app shell</Link>
            </Button>
          </div>
        </div>

        <div className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ImageIcon,
              title: "Rich Media Posts",
              desc: "Upload images, videos, audio, and mixed carousels straight to Cloudinary with signed uploads.",
            },
            {
              icon: MessageCircle,
              title: "Real-time Chat",
              desc: "Instant 1:1 messaging with typing indicators, read receipts, replies, and media attachments.",
            },
            {
              icon: Video,
              title: "Explore & Search",
              desc: "Discover trending hashtags, creators, videos, and public posts across the community.",
            },
            {
              icon: ShieldCheck,
              title: "Secure by Default",
              desc: "Supabase Auth with OTP verification and strict Row Level Security on every table.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-accent/30"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-foreground">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-semibold">{feat.title}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

