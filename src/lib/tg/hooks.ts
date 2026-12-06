"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiBlob, getInitData } from "./api";

const cache = new Map<string, unknown>();

/** Загрузка JSON с заголовком tma; кэш для мгновенного «Назад» */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | undefined>(() => (path ? (cache.get(path) as T | undefined) : undefined));
  const [error, setError] = useState<{ message: string; status: number } | null>(null);
  const [loading, setLoading] = useState(!data);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    try {
      const d = await api<T>(path);
      if (n !== seq.current) return;
      cache.set(path, d);
      setData(d);
      setError(null);
    } catch (e) {
      if (n !== seq.current) return;
      setError({ message: (e as Error).message, status: (e as { status?: number }).status ?? 0 });
    } finally {
      if (n === seq.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка данных при смене пути
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}

export function invalidate(prefix = "") {
  for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k);
}

/** Realtime пары: читаем SSE через fetch (чтобы передать заголовок tma), переподключаемся */
export function useLive(onUpdate: () => void) {
  const cb = useRef(onUpdate);
  useEffect(() => {
    cb.current = onUpdate;
  });
  useEffect(() => {
    let stop = false;
    let ctrl: AbortController | null = null;
    const loop = async () => {
      while (!stop) {
        try {
          const initData = await getInitData();
          ctrl = new AbortController();
          const res = await fetch("/api/live", { headers: initData ? { Authorization: `tma ${initData}` } : {}, signal: ctrl.signal });
          if (!res.ok || !res.body) throw new Error("live");
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let i;
            while ((i = buf.indexOf("\n\n")) >= 0) {
              const chunk = buf.slice(0, i);
              buf = buf.slice(i + 2);
              if (chunk.includes("event: update")) cb.current();
            }
          }
        } catch {
          if (stop) return;
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    };
    loop();
    const onVisible = () => document.visibilityState === "visible" && cb.current();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      ctrl?.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}

const blobCache = new Map<string, string>();

/** URL картинки из /api/media (запрос с заголовком tma → blob URL) */
export function useMediaUrl(src: string | null | undefined) {
  const needsAuth = !!src && src.startsWith("/api/media/");
  const [url, setUrl] = useState<string | null>(() => (!src ? null : needsAuth ? blobCache.get(src) ?? null : src));
  useEffect(() => {
    if (!src) return;
    if (!needsAuth) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- внешний URL без загрузки
      setUrl(src);
      return;
    }
    if (blobCache.has(src)) {
      setUrl(blobCache.get(src)!);
      return;
    }
    let alive = true;
    apiBlob(src)
      .then((b) => {
        const u = URL.createObjectURL(b);
        blobCache.set(src, u);
        if (alive) setUrl(u);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [src, needsAuth]);
  return url;
}
