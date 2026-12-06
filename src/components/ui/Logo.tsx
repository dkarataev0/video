import Link from "next/link";
import { APP_NAME } from "@/lib/catalog";

export function HeartMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lg-heart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D63D86" />
          <stop offset="1" stopColor="#F07AB0" />
        </linearGradient>
      </defs>
      <path
        d="M16 28.2c-.5 0-1-.2-1.4-.5C8.4 22.6 3 18.2 3 11.9 3 8 6 5 9.8 5c2.5 0 4.6 1.3 6.2 3.4C17.6 6.3 19.7 5 22.2 5 26 5 29 8 29 11.9c0 6.3-5.4 10.7-11.6 15.8-.4.3-.9.5-1.4.5z"
        fill="url(#lg-heart)"
      />
      <ellipse cx="10.5" cy="10.5" rx="3" ry="2" fill="#fff" opacity=".45" transform="rotate(-30 10.5 10.5)" />
    </svg>
  );
}

export function Logo({ href = "/", size = 28 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-full" aria-label={`${APP_NAME} — на главную`}>
      <HeartMark size={size} />
      <span className="text-[22px] font-extrabold lowercase tracking-tight text-ink">{APP_NAME}</span>
    </Link>
  );
}
