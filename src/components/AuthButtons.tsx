import type { ReactNode } from "react";

export type ProviderFlags = { vk: boolean; yandex: boolean; telegram: boolean; dev: boolean };

function VkIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12.8 17.5c-5.5 0-8.6-3.8-8.7-10h2.7c.1 4.6 2.1 6.5 3.7 6.9V7.5h2.6v3.9c1.6-.2 3.2-2 3.8-3.9h2.5c-.4 2.4-2.2 4.2-3.5 4.9 1.3.6 3.3 2.1 4.1 5.1h-2.8c-.6-1.9-2.1-3.4-4.1-3.6v3.6h-.3z" />
    </svg>
  );
}
function YaIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#FC3F1D" />
      <path fill="#fff" d="M13.3 6.2h-1.1c-2 0-3.1 1-3.1 2.6 0 1.8.8 2.6 2.3 3.6l1.3.8-3.6 5.4H6.4l3.3-4.8C7.8 12.4 6.7 11.1 6.7 8.9 6.7 6.1 8.6 4.2 12.2 4.2h3.6v15.4h-2.5V6.2z" />
    </svg>
  );
}
function TgIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M21.4 4.3 18.3 19c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.5.5-1 .5l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L6.5 13 2 11.6c-1-.3-1-1 .2-1.5L20 3.2c.8-.3 1.6.2 1.4 1.1z" />
    </svg>
  );
}

const BTN = "flex h-12 w-full items-center justify-center gap-2.5 rounded-full px-5 text-[15px] font-extrabold transition active:scale-[0.98] hover:-translate-y-0.5";

export function authHref(provider: "vk" | "yandex" | "telegram", returnTo: string) {
  return `/api/auth/${provider}?returnTo=${encodeURIComponent(returnTo)}`;
}

export function AuthButtons({ returnTo, providers, compact }: { returnTo: string; providers?: ProviderFlags; compact?: boolean }): ReactNode {
  const h = compact ? " !h-11 text-sm" : "";
  return (
    <div className="flex w-full flex-col gap-2.5">
      <a href={authHref("vk", returnTo)} className={`${BTN}${h} bg-[#0077FF] text-white shadow-[0_8px_20px_rgba(0,119,255,.25)]`}>
        <VkIcon /> Войти через VK ID
      </a>
      <a href={authHref("yandex", returnTo)} className={`${BTN}${h} bg-[#1F1F1F] text-white shadow-[0_8px_20px_rgba(0,0,0,.18)]`}>
        <YaIcon /> Войти с Яндекс ID
      </a>
      <a href={authHref("telegram", returnTo)} className={`${BTN}${h} bg-[#2AABEE] text-white shadow-[0_8px_20px_rgba(42,171,238,.28)]`}>
        <TgIcon /> Войти через Telegram
      </a>
      {providers?.dev && (
        <form action="/api/auth/dev" method="post" className="w-full">
          <input type="hidden" name="returnTo" value={returnTo} />
          <button className={`${BTN}${h} border-2 border-dashed border-[#E2D8EA] bg-white text-muted`}>
            Тестовый вход (dev)
          </button>
        </form>
      )}
    </div>
  );
}
