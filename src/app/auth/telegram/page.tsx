"use client";
import { useEffect, useState } from "react";
import { HeartMark } from "@/components/ui/Logo";

export default function TelegramReturn() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const m = window.location.hash.match(/tgAuthResult=([^&]+)/);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hash доступен только на клиенте
    if (!m) { setError("Telegram не вернул данные входа"); return; }
    let data: unknown;
    try {
      const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
      data = JSON.parse(decodeURIComponent(escape(atob(b64 + "===".slice((b64.length + 3) % 4)))));
    } catch {
      setError("Не удалось прочитать ответ Telegram");
      return;
    }
    fetch("/api/auth/telegram/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        window.location.replace(j.returnTo || "/app");
      })
      .catch((e) => setError(e.message || "Ошибка входа"));
  }, []);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="animate-pulse"><HeartMark size={56} /></div>
      {error ? (
        <>
          <p className="font-bold">{error}</p>
          <a href="/onboarding?step=login" className="font-extrabold text-accent underline">Попробовать снова</a>
        </>
      ) : (
        <p className="font-bold text-muted">Входим через Telegram…</p>
      )}
    </main>
  );
}
