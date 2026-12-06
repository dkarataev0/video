"use client";
/* eslint-disable @next/next/no-img-element */
import { Emoji } from "./Emoji";
import { useMediaUrl } from "@/lib/tg/hooks";

export function avatarSrc(avatar: string | null | undefined) {
  if (!avatar || avatar.startsWith("emoji:")) return null;
  if (avatar.startsWith("media:")) return `/api/media/${avatar.slice(6)}`;
  if (avatar.startsWith("data:") || avatar.startsWith("https://")) return avatar;
  return null;
}

export function Avatar({
  avatar, name, size = 48, ring = "var(--card)", done, className = "",
}: { avatar?: string | null; name?: string; size?: number; ring?: string; done?: boolean; className?: string }) {
  const src = useMediaUrl(avatarSrc(avatar));
  const emoji = avatar?.startsWith("emoji:") ? avatar.slice(6) : null;
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-pink to-lavender" style={{ boxShadow: `0 0 0 3px ${ring}` }}>
        {src ? (
          <img src={src} alt={name ? `Фото: ${name}` : ""} width={size} height={size} className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
        ) : emoji ? (
          <Emoji name={emoji} size={Math.round(size * 0.72)} alt="" />
        ) : (
          <span className="font-extrabold text-accent" style={{ fontSize: size * 0.4 }}>{(name || "?").slice(0, 1).toUpperCase()}</span>
        )}
      </span>
      {done !== undefined && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 border-card text-white ${done ? "bg-[#2FBF71]" : "bg-line"}`}
          style={{ width: Math.max(16, size * 0.38), height: Math.max(16, size * 0.38) }}
          aria-label={done ? "ответил(а)" : "ещё не ответил(а)"}
        >
          {done ? (
            <svg viewBox="0 0 16 16" width="60%" height="60%" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : (
            <span className="block h-1 w-1 rounded-full bg-card" />
          )}
        </span>
      )}
    </span>
  );
}
