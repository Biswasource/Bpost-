"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Volume2 } from "lucide-react";
import type { PostMedia } from "@/types";
import { cn } from "@/lib/utils";
import { getOptimizedImageUrl } from "@/lib/cloudinary/urls";

export function MediaCarousel({ media }: { media: PostMedia[] }) {
  const [index, setIndex] = useState(0);
  if (!media || media.length === 0) return null;

  const current = media[index] ?? media[0];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-muted/40">
      {current.media_type === "image" && (
        <img
          src={getOptimizedImageUrl(current.media_url, 1200)}
          alt="Post media"
          loading="lazy"
          className="max-h-[540px] w-full object-cover"
        />
      )}

      {current.media_type === "video" && (
        <video
          src={current.media_url}
          poster={current.thumbnail_url ?? undefined}
          controls
          playsInline
          preload="metadata"
          className="max-h-[540px] w-full bg-black object-contain"
        />
      )}

      {current.media_type === "audio" && (
        <div className="flex items-center gap-4 p-5 bg-secondary/40">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Volume2 className="h-5 w-5" />
          </div>
          <audio src={current.media_url} controls className="w-full" />
        </div>
      )}

      {media.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((i) => (i === 0 ? media.length - 1 : i - 1))}
            aria-label="Previous media"
            className="absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition-opacity hover:bg-black/75 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => (i === media.length - 1 ? 0 : i + 1))}
            aria-label="Next media"
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition-opacity hover:bg-black/75 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/40 px-2 py-1 backdrop-blur-xs">
            {media.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={cn(
                  "h-1.5 rounded-full transition-all cursor-pointer",
                  idx === index ? "w-4 bg-white" : "w-1.5 bg-white/50"
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

