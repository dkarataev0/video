"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { Splash, ErrorScreen } from "@/components/tma/Screens";
import { useMainButton, useSecondaryButton } from "@/components/tma/BottomButtons";
import { useSession } from "@/components/tma/Session";
import { useApi, invalidate } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { haptic } from "@/lib/tg/webapp";

type Info = { inviter: { name: string; avatar: string | null }; self: boolean; alreadyPaired: boolean; full: boolean; youHavePartner: boolean };

function Join() {
  const code = useSearchParams().get("code") ?? "";
  const router = useRouter();
  const { boot, reload } = useSession();
  const { data, error } = useApi<Info>(`/api/couple/inviter?code=${encodeURIComponent(code)}`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canAccept = !!data && !data.self && !data.alreadyPaired && !data.full && !data.youHavePartner;

  const accept = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/couple/join", { method: "POST", json: { code } });
      haptic.success();
      invalidate("/api/");
      await reload();
      router.replace(boot.user.onboarded ? "/app" : "/app/onboarding");
    } catch (e) {
      setErr((e as Error).message);
      haptic.error();
      setBusy(false);
    }
  };

  useMainButton(data ? (canAccept ? { text: "Принять", onClick: accept, loading: busy, shine: true } : { text: "К играм", onClick: () => router.replace("/app") }) : null);
  useSecondaryButton(canAccept ? { text: "Не сейчас", onClick: () => router.replace(boot.user.onboarded ? "/app" : "/app/onboarding") } : null);

  if (error) return <ErrorScreen title="Приглашение не найдено" text="Попросите партнёра отправить ссылку ещё раз." />;
  if (!data) return <Splash />;

  const msg = data.self
    ? { emoji: "letter", title: "Это ваше приглашение", text: "Отправьте ссылку партнёру — он откроет её у себя в Telegram." }
    : data.alreadyPaired
      ? { emoji: "party", title: "Вы уже в этой паре", text: "Можно играть!" }
      : data.full
        ? { emoji: "lock", title: "Эта пара уже собрана", text: "По одной ссылке может присоединиться только один человек." }
        : data.youHavePartner
          ? { emoji: "thinking", title: "У вас уже есть пара", text: "Чтобы принять приглашение, сначала выйдите из текущей пары в профиле." }
          : null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
      {msg ? (
        <>
          <Emoji name={msg.emoji} size={88} />
          <h1 className="mt-4 text-[26px] font-extrabold">{msg.title}</h1>
          <p className="mt-2 max-w-sm text-muted">{msg.text}</p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-center -space-x-4">
            <Avatar avatar={data.inviter.avatar} name={data.inviter.name} size={96} ring="var(--p-pink)" />
            <span className="z-10 flex h-12 w-12 items-center justify-center rounded-full bg-card shadow-[var(--shadow-soft)]"><Emoji name="heart" size={30} /></span>
            <Avatar avatar={boot.user.avatar ?? "emoji:smile"} name={boot.user.name} size={96} ring="var(--p-lavender)" />
          </div>
          <h1 className="mt-6 text-[28px] font-extrabold leading-tight">{data.inviter.name} приглашает тебя играть вдвоём</h1>
          <p className="mt-2 max-w-sm text-muted">Отвечайте каждый со своего телефона и смотрите, где ваши ответы совпали. После присоединения — 3 дня Premium в подарок.</p>
          {err && <p role="alert" className="mt-4 text-sm font-bold text-accent">{err}</p>}
        </>
      )}
    </div>
  );
}

export default function JoinPage() {
  return <Suspense fallback={<Splash />}><Join /></Suspense>;
}
