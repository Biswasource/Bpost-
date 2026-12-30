"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Compass,
  PlusSquare,
  MessageCircle,
  Bell,
  Bookmark,
  User,
  Settings,
  LogOut,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { cn, getInitials } from "@/lib/utils";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppStore } from "@/store/use-app-store";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/search", label: "Search", icon: Search },
  { href: "/create", label: "Create", icon: PlusSquare },
  { href: "/messages", label: "Messages", icon: MessageCircle, badge: "messages" as const },
  { href: "/notifications", label: "Notifications", icon: Bell, badge: "notifications" as const },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function SidebarNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, unreadMessages, unreadNotifications, setProfile } =
    useAppStore();

  const profileHref = profile?.username
    ? `/profile/${profile.username}`
    : "/settings/profile";

  async function handleLogout() {
    if (!isSupabaseConfigured()) {
      router.push("/login");
      return;
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    setProfile(null);
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-border bg-card/50 px-3 py-5 lg:flex">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-3">
          <BrandLogo />
          <ThemeToggle />
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/home" && pathname.startsWith(item.href));
            const count =
              item.badge === "messages"
                ? unreadMessages
                : item.badge === "notifications"
                  ? unreadNotifications
                  : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent text-foreground font-semibold"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                  {item.label}
                </span>
                {count > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            );
          })}

          <Link
            href={profileHref}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              pathname.startsWith("/profile/")
                ? "bg-accent text-foreground font-semibold"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
            )}
          >
            <User className="h-[19px] w-[19px]" />
            Profile
          </Link>
        </nav>

        <div className="px-1">
          <Button asChild className="w-full" size="lg">
            <Link href="/create">
              <PlusSquare className="h-4 w-4" />
              New Post
            </Link>
          </Button>
        </div>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex w-full items-center gap-3 rounded-xl border border-transparent p-2 text-left transition-colors hover:border-border hover:bg-accent/60 cursor-pointer">
            <Avatar className="h-9 w-9">
              <AvatarImage src={profile?.avatar_url ?? undefined} />
              <AvatarFallback>
                {getInitials(profile?.display_name ?? profile?.username)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {profile?.display_name || "Guest User"}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                @{profile?.username || "setup_profile"}
              </p>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuItem asChild>
            <Link href={profileHref}>
              <User className="h-4 w-4" />
              View Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings className="h-4 w-4" />
              Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={handleLogout}
            className="text-destructive focus:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </aside>
  );
}

export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md lg:hidden">
      <BrandLogo />
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/search" aria-label="Search">
            <Search className="h-5 w-5" />
          </Link>
        </Button>
        <ThemeToggle />
      </div>
    </header>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { profile, unreadMessages, unreadNotifications } = useAppStore();
  const profileHref = profile?.username
    ? `/profile/${profile.username}`
    : "/settings/profile";

  const items = [
    { href: "/home", label: "Home", icon: Home },
    { href: "/explore", label: "Explore", icon: Compass },
    { href: "/create", label: "Create", icon: PlusSquare },
    { href: "/messages", label: "Chat", icon: MessageCircle, count: unreadMessages },
    { href: "/notifications", label: "Alerts", icon: Bell, count: unreadNotifications },
    { href: profileHref, label: "Profile", icon: User },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-border bg-background/95 px-2 backdrop-blur-md lg:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/home"
            ? pathname === "/home"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.label}
            href={item.href}
            aria-label={item.label}
            className={cn(
              "relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
              active ? "text-foreground bg-accent" : "text-muted-foreground"
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
            {item.count && item.count > 0 ? (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {item.count > 9 ? "9+" : item.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

