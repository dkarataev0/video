"use client";
import { m } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "../ui/Avatar";
import { Button, ButtonLink } from "../ui/Button";
import { Emoji } from "../ui/Emoji";
import { ymGoal } from "../Metrika";
import { FORMAT_BY_KEY, type FormatKey } from "@/lib/catalog";

export function Waiting({ gameId, title, format, partner }: { gameId: string; title: string; format: FormatKey; partner: { name: string; avatar: string | null } | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const f = FORMAT_BY_KEY[format];

  const remind = async () => {
    setBusy(true);
    const r = await fetch("/api/remind", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gameId }) });
    const j = await r.json();
    setBusy(false);
    if (j.sent) { setMsg("Напомнили в Telegram 💌"); ymGoal("partner_reminded"); return; }
    if (j.reason === "cooldown") { setMsg(`Уже напомнили. Повторить можно через ${j.minutes} мин.`); return; }
    // Партнёр не входил через Telegram — делимся ссылкой
    const url = `${window.location.origin}/app/game/${window.location.pathname.split("/").pop()}`;
    const text = `Я ответил(а) в игре «${title}» — твоя очередь! 💞`;
    if (navigator.share) {
      try { await navigator.share({ text, url }); return; } catch {}
    }
    await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => {});
    setMsg("Партнёр не подключал Telegram — ссылка скопирована, отправьте её в любом мессенджере.");
  };

  return (
    <div className="flex flex-col items-center pt-8 text-center">
      <m.div animate={{ y: [0, -10, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
        <Emoji name="hourglass" size={96} priority />
      </m.div>
      <p className="mt-4 text-[12px] font-extrabold tracking-wider text-accent">{f.label}</p>
      <h1 className="mt-1 text-[28px] font-extrabold leading-tight">Ваши ответы сохранены!</h1>
      {partner ? (
        <>
          <p className="mt-2 max-w-sm text-muted">Результаты «{title}» откроются, как только {partner.name} тоже ответит. Страница обновится сама.</p>
          <div className="mt-6 flex items-center gap-3 rounded-full bg-white px-4 py-2 shadow-[var(--shadow-soft)]">
            <Avatar avatar={partner.avatar} name={partner.name} size={36} done={false} />
            <span className="text-sm font-bold">{partner.name} ещё отвечает…</span>
          </div>
          <div className="mt-8 flex w-full max-w-sm flex-col gap-2.5">
            <Button size="lg" onClick={remind} disabled={busy}><Emoji name="bell" size={24} /> Напомнить партнёру</Button>
            <ButtonLink href="/app" variant="soft" size="lg">К другим играм</ButtonLink>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-sm text-muted">Пригласите партнёра — когда он ответит, вы увидите, где совпали.</p>
          <div className="mt-8 flex w-full max-w-sm flex-col gap-2.5">
            <ButtonLink href="/app/invite" size="lg">Пригласить партнёра</ButtonLink>
            <ButtonLink href="/app" variant="soft" size="lg">К другим играм</ButtonLink>
          </div>
        </>
      )}
      {msg && <p role="status" className="mt-4 max-w-sm rounded-2xl bg-mint px-4 py-3 text-sm font-bold">{msg}</p>}
      <Link href="/legal/privacy" className="mt-8 text-xs text-muted underline">🔒 Ответы видите только вы двое</Link>
    </div>
  );
}
