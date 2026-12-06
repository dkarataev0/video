"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Подписка на realtime-события пары: при изменении перерисовываем серверные данные */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    let es: EventSource | null = null;
    let fallback: ReturnType<typeof setInterval> | undefined;
    if ("EventSource" in window) {
      es = new EventSource("/api/events");
      es.addEventListener("update", () => router.refresh());
    } else {
      fallback = setInterval(() => router.refresh(), 5000);
    }
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      es?.close();
      clearInterval(fallback);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);
  return null;
}
