import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/home",
  className,
  showText = true,
}: {
  href?: string;
  className?: string;
  showText?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 font-semibold tracking-tight text-foreground transition-opacity hover:opacity-85",
        className
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M7 5.5C7 4.67157 7.67157 4 8.5 4H13C15.7614 4 18 6.23858 18 9C18 10.6569 17.1932 12.1257 15.95 13.0355C17.7176 13.7945 18.95 15.5523 18.95 17.6C18.95 20.3614 16.7114 22.6 13.95 22.6H8.5C7.67157 22.6 7 21.9284 7 21.1V5.5Z"
            fill="currentColor"
            transform="translate(0, -1.3) scale(0.92)"
          />
          <circle cx="19" cy="6" r="2.2" fill="currentColor" opacity="0.55" />
        </svg>
      </span>
      {showText && <span className="text-xl font-bold tracking-tight">BPost</span>}
    </Link>
  );
}

