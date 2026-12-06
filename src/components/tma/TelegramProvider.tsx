"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { tg } from "@/lib/tg/webapp";
import { isDevMock } from "@/lib/tg/api";

type Ctx = {
  /** null — ещё не знаем (до гидрации) */
  mounted: boolean;
  /** открыто в настоящем Telegram */
  native: boolean;
  /** можно работать как Mini App: Telegram или dev-мок */
  inApp: boolean;
  scheme: "light" | "dark";
};
const TelegramCtx = createContext<Ctx>({ mounted: false, native: false, inApp: false, scheme: "light" });

export const useTelegram = () => useContext(TelegramCtx);
/** true — Mini App внутри Telegram (или dev-мок), false — обычный браузер, null — ещё определяем */
export function useIsTelegram(): boolean | null {
  const c = useTelegram();
  return c.mounted ? c.inApp : null;
}

const BG = { light: "#FFFFFF", dark: "#1C1A20" } as const;

function applyTheme(scheme: "light" | "dark") {
  document.documentElement.dataset.theme = scheme;
  document.documentElement.style.colorScheme = scheme;
  const w = tg();
  if (!w) return;
  const bg = BG[scheme];
  try {
    w.setHeaderColor(bg);
    w.setBackgroundColor(bg);
    if (w.isVersionAtLeast("7.10")) w.setBottomBarColor?.(bg);
  } catch {}
}

/** Обработчик нативной «Назад» для текущего экрана (иначе — router.back) */
let backOverride: (() => void) | null = null;
export function useBackHandler(handler: (() => void) | null) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  const has = !!handler;
  useEffect(() => {
    if (!has) return;
    const fn = () => ref.current?.();
    backOverride = fn;
    return () => {
      if (backOverride === fn) backOverride = null;
    };
  }, [has]);
}

export function TelegramProvider({ children }: { children: ReactNode }) {
  const [ctx, setCtx] = useState<Ctx>({ mounted: false, native: false, inApp: false, scheme: "light" });
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const w = tg();
    let scheme: "light" | "dark" = "light";
    if (w) {
      w.ready();
      w.expand();
      if (w.isVersionAtLeast("7.7")) w.disableVerticalSwipes?.();
      scheme = w.colorScheme === "dark" ? "dark" : "light";
      w.onEvent("themeChanged", () => {
        const s = w.colorScheme === "dark" ? "dark" : "light";
        applyTheme(s);
        setCtx((c) => ({ ...c, scheme: s }));
      });
    } else {
      // вне Telegram (браузер, разработка): ?theme=dark|light запоминается, иначе — системная тема
      const q = new URLSearchParams(location.search).get("theme");
      if (q === "dark" || q === "light") sessionStorage.setItem("theme", q);
      const saved = sessionStorage.getItem("theme");
      scheme = saved === "dark" || (!saved && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
    }
    applyTheme(scheme);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- окружение Telegram известно только на клиенте
    setCtx({ mounted: true, native: !!w, inApp: !!w || isDevMock(), scheme });

    // eruda — консоль на телефоне, только в разработке
    if (process.env.NODE_ENV === "development" && (w || location.search.includes("eruda"))) {
      import("eruda").then((m) => m.default.init()).catch(() => {});
    }
  }, []);

  // Нативная BackButton на всех экранах, кроме главного
  useEffect(() => {
    const w = tg();
    if (!w) return;
    const isHome = pathname === "/app" || pathname === "/app/";
    const onBack = () => {
      if (backOverride) return backOverride();
      if (window.history.length > 1) router.back();
      else router.replace("/app");
    };
    if (isHome) {
      w.BackButton.hide();
      return;
    }
    w.BackButton.show();
    w.BackButton.onClick(onBack);
    return () => w.BackButton.offClick(onBack);
  }, [pathname, router]);

  return <TelegramCtx.Provider value={ctx}>{children}</TelegramCtx.Provider>;
}

/** Кнопка «Назад» вне Telegram (dev) — в Telegram её роль играет нативная BackButton */
export function FallbackBack() {
  const { native, mounted } = useTelegram();
  const pathname = usePathname();
  const router = useRouter();
  if (!mounted || native || pathname === "/app") return null;
  return (
    <button
      type="button"
      aria-label="Назад"
      onClick={() => (backOverride ? backOverride() : window.history.length > 1 ? router.back() : router.replace("/app"))}
      className="mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-2xl font-extrabold text-ink"
    >
      ‹
    </button>
  );
}
