"use client";
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApi, useLive, invalidate } from "@/lib/tg/hooks";
import { Splash, ErrorScreen } from "./Screens";

export type Person = { id: string; name: string; avatar: string | null };
export type PremiumView = {
  active: boolean;
  source: "subscription" | "gift" | "trial" | null;
  until: string | null;
  trialUntil: string | null;
  packs: string[];
  subscription: { status: "active" | "canceled" | "expired"; paidUntil: string; priceStars: number; canceledAt: string | null; payerName: string; isPayer: boolean } | null;
};
export type Boot = {
  user: Person & { topics: string[]; onboarded: boolean; allowsWriteToPm: boolean; ageConfirmed: boolean };
  couple: { id: string; inviteCode: string; inviteLink: string; partner: Person | null; pairedAt: string | null; streak: number };
  premium: PremiumView;
  start: { type: string; value?: string } | null;
  startKey: string | null;
  isAdmin: boolean;
};

type Ctx = { boot: Boot; reload: () => Promise<void>; onLive: (cb: () => void) => () => void };
const SessionCtx = createContext<Ctx | null>(null);
export const useSession = () => useContext(SessionCtx)!;

/** Подписка экрана на realtime-обновления пары */
export function useLiveRefresh(cb: () => void) {
  const { onLive } = useSession();
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => onLive(() => ref.current()), [onLive]);
}

const START_ROUTES: Record<string, (v?: string) => string> = {
  invite: (v) => `/app/join?code=${encodeURIComponent(v ?? "")}`,
  game: (v) => `/app/game/${v}`,
  gift: (v) => `/app/gift?code=${encodeURIComponent(v ?? "")}`,
  premium: () => "/app/premium",
  winback: () => "/app/premium?offer=winback",
  subscription: () => "/app/profile/subscription",
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<Boot>("/api/bootstrap");
  const router = useRouter();
  const pathname = usePathname();
  const listeners = useRef(new Set<() => void>());

  const onLive = useCallback((cb: () => void) => {
    listeners.current.add(cb);
    return () => {
      listeners.current.delete(cb);
    };
  }, []);

  useLive(() => {
    invalidate("/api/");
    reload();
    listeners.current.forEach((l) => l());
  });

  // start_param: inv_<code>, game_<id>, gift_<code>, premium, winback, subscription — обрабатываем один раз
  // pendingStart — куда уже ведём по start_param: пока переход не завершился, не перебиваем его онбордингом
  const pendingStart = useRef<string | null>(null);
  useEffect(() => {
    if (!data) return;
    if (data.start && data.startKey && sessionStorage.getItem("start_handled") !== data.startKey) {
      sessionStorage.setItem("start_handled", data.startKey);
      const to = START_ROUTES[data.start.type]?.(data.start.value);
      if (to) {
        pendingStart.current = to.split("?")[0];
        return router.replace(to);
      }
    }
    if (pendingStart.current) {
      if (pathname !== pendingStart.current) return;
      pendingStart.current = null;
    }
    if (!data.user.onboarded && pathname === "/app") router.replace("/app/onboarding");
  }, [data, pathname, router]);

  if (error) {
    return error.status === 401 ? (
      <ErrorScreen title="Сессия устарела" text="Закройте и снова откройте приложение из Telegram — так мы проверим, что это вы." />
    ) : (
      <ErrorScreen title="Не удалось загрузить" text={error.message} onRetry={reload} />
    );
  }
  if (!data) return <Splash />;
  return <SessionCtx.Provider value={{ boot: data, reload, onLive }}>{children}</SessionCtx.Provider>;
}
