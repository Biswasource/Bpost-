import Link from "next/link";
import { Bell, ChevronRight, Lock, Shield, User } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const ITEMS = [
  {
    href: "/settings/profile",
    title: "Profile",
    description: "Update avatar, username, display name, bio, and website",
    icon: User,
  },
  {
    href: "/settings/account",
    title: "Account",
    description: "Manage email, password, and session sign out",
    icon: Shield,
  },
  {
    href: "/settings/privacy",
    title: "Privacy & Safety",
    description: "Toggle private account and manage blocked users",
    icon: Lock,
  },
  {
    href: "/settings/notifications",
    title: "Notifications",
    description: "Choose which activity triggers notifications",
    icon: Bell,
  },
];

export default function SettingsIndexPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your BPost account, privacy, and preferences
        </p>
      </div>

      <div className="space-y-2.5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href}>
              <Card className="transition-colors hover:bg-accent/40">
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

