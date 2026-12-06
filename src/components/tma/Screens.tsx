"use client";
import { HeartMark } from "../ui/Logo";
import { Emoji } from "../ui/Emoji";
import { Button } from "../ui/Button";

export function Splash() {
  return (
    <div className="flex flex-1 items-center justify-center py-40" role="status" aria-label="Загрузка">
      <div className="animate-pulse"><HeartMark size={56} /></div>
    </div>
  );
}

export function ErrorScreen({ title, text, onRetry }: { title: string; text?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center">
      <Emoji name="thinking" size={88} />
      <h1 className="text-[24px] font-extrabold">{title}</h1>
      {text && <p className="max-w-sm text-muted">{text}</p>}
      {onRetry && <Button className="mt-4" onClick={onRetry}>Повторить</Button>}
    </div>
  );
}

export function ScreenTitle({ emoji, title, sub }: { emoji?: string; title: string; sub?: string }) {
  return (
    <div className="text-center">
      {emoji && <Emoji name={emoji} size={76} className="mx-auto mb-3" priority />}
      <h1 className="text-[28px] font-extrabold leading-tight">{title}</h1>
      {sub && <p className="mx-auto mt-2 max-w-sm text-[16px] leading-snug text-muted">{sub}</p>}
    </div>
  );
}
