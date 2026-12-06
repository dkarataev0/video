"use client";
import { useState } from "react";
import { Button } from "./ui/Button";
import { ymGoal } from "./Metrika";
import { APP_NAME } from "@/lib/catalog";
import { canShareMessage, haptic, openUrl, shareMessage } from "@/lib/tg/webapp";
import { api } from "@/lib/tg/api";

export const inviteText = `Давай поиграем в «${APP_NAME}» — вопросы и мини-игры для нас двоих 💞`;

/** Нативный шаринг Telegram: t.me/share/url через openTelegramLink */
export function shareInviteLink(link: string) {
  ymGoal("invite_shared");
  api("/api/track", { method: "POST", json: { name: "invite_shared", props: { via: "share_url" } } }).catch(() => {});
  openUrl(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(inviteText)}`);
}

/** Карточка с картинкой и кнопкой «Играть»: savePreparedInlineMessage → shareMessage */
export async function shareInviteCard() {
  const { id } = await api<{ id: string }>("/api/invite/prepared", { method: "POST" });
  const sent = await shareMessage(id);
  if (sent) api("/api/track", { method: "POST", json: { name: "share_message" } }).catch(() => {});
  return sent;
}

export function ShareInvite({ link, code }: { link: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      haptic.success();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr("Не получилось скопировать — нажмите «Пригласить»");
    }
  };
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="rounded-[24px] bg-pink p-4 text-center">
        <p className="text-[13px] font-bold text-muted">Код приглашения</p>
        <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.3em] text-accent">{code}</p>
        <p className="mt-2 truncate text-[13px] font-semibold text-muted" title={link}>{link.replace(/^https?:\/\//, "")}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {canShareMessage() && (
          <Button variant="soft" onClick={() => shareInviteCard().catch((e) => setErr(e.message))}>Отправить карточкой</Button>
        )}
        <Button variant="soft" onClick={copy} className={canShareMessage() ? "" : "col-span-2"} aria-live="polite">{copied ? "Скопировано ✓" : "Скопировать ссылку"}</Button>
      </div>
      {err && <p role="alert" className="text-center text-sm font-bold text-accent">{err}</p>}
    </div>
  );
}
