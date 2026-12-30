"use client";

import Link from "next/link";
import { AlertTriangle, ExternalLink } from "lucide-react";

export function SetupBanner({
  supabaseConfigured,
  cloudinaryConfigured,
}: {
  supabaseConfigured: boolean;
  cloudinaryConfigured: boolean;
}) {
  if (supabaseConfigured && cloudinaryConfigured) return null;

  return (
    <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-amber-900 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-medium">
            {!supabaseConfigured && !cloudinaryConfigured
              ? "Supabase & Cloudinary are not connected yet."
              : !supabaseConfigured
                ? "Supabase is not connected yet."
                : "Cloudinary is not connected yet."}
          </p>
          <p className="text-xs opacity-85">
            Copy <code>.env.example</code> to <code>.env.local</code> and add your keys to enable live auth, database, and media uploads.
          </p>
        </div>
      </div>
      <Link
        href="/settings"
        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-medium hover:bg-amber-500/30"
      >
        Setup info <ExternalLink className="h-3 w-3" />
      </Link>
    </div>
  );
}

