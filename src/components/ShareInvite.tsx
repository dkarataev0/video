"use client";
import { useState } from "react";
import { Button } from "./ui/Button";
import { ymGoal } from "./Metrika";
import { APP_NAME } from "@/lib/catalog";

export function ShareInvite({ url, code }: { url: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Давай поиграем в «${APP_NAME}» — вопросы и мини-игры для нас двоих 💞`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    ymGoal("invite_copied");
    setTimeout(() => setCopied(false), 2000);
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: APP_NAME, text, url });
        ymGoal("invite_shared");
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    copy();
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="rounded-[24px] bg-pink p-4 text-center">
        <p className="text-[13px] font-bold text-muted">Код приглашения</p>
        <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.3em] text-accent">{code}</p>
        <p className="mt-2 truncate text-[13px] font-semibold text-muted" title={url}>{url.replace(/^https?:\/\//, "")}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={share}>Поделиться</Button>
        <Button variant="soft" onClick={copy} aria-live="polite">{copied ? "Скопировано ✓" : "Скопировать"}</Button>
      </div>
    </div>
  );
}
