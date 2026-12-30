import {
  MobileBottomNav,
  MobileTopBar,
  SidebarNav,
} from "@/components/layout/app-nav";
import { RightSidebar } from "@/components/layout/right-sidebar";
import { RealtimeHydrator } from "@/components/layout/realtime-hydrator";
import { SetupBanner } from "@/components/layout/setup-banner";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabaseOk = isSupabaseConfigured();
  const cloudinaryOk = isCloudinaryConfigured();

  return (
    <div className="min-h-screen bg-background">
      <RealtimeHydrator />
      <MobileTopBar />
      <div className="mx-auto flex w-full max-w-[1440px]">
        <SidebarNav />
        <main className="min-h-[calc(100vh-3.5rem)] min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 lg:min-h-screen lg:pb-10">
          <div className="mx-auto w-full max-w-2xl">
            <SetupBanner
              supabaseConfigured={supabaseOk}
              cloudinaryConfigured={cloudinaryOk}
            />
            {children}
          </div>
        </main>
        <RightSidebar />
      </div>
      <MobileBottomNav />
    </div>
  );
}

