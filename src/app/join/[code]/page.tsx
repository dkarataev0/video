import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/server/db";
import { getCurrentUser, getCouple } from "@/lib/server/users";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { Emoji } from "@/components/ui/Emoji";
import { JoinButton } from "@/components/app/JoinButton";

export const metadata: Metadata = {
  title: "Приглашение в пару",
  description: "Вас пригласили играть вдвоём: вопросы и мини-игры для пар.",
  robots: { index: false },
};

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const couple = await db.couple.findUnique({ where: { inviteCode: code.toUpperCase() }, include: { user1: true } });
  const me = await getCurrentUser();
  const myCouple = me ? await getCouple(me.id) : null;
  const inviter = couple?.user1;

  let body: React.ReactNode;
  if (!couple || !inviter) {
    body = (
      <>
        <Emoji name="thinking" size={88} className="mx-auto" />
        <h1 className="mt-4 text-[28px] font-extrabold">Приглашение не найдено</h1>
        <p className="mt-2 text-muted">Проверьте ссылку или попросите партнёра отправить её ещё раз.</p>
        <ButtonLink href="/" className="mt-8">На главную</ButtonLink>
      </>
    );
  } else if (me && myCouple?.id === couple.id) {
    body = (
      <>
        <Emoji name="party" size={88} className="mx-auto" />
        <h1 className="mt-4 text-[28px] font-extrabold">Вы уже в этой паре</h1>
        <ButtonLink href="/app" className="mt-8">Открыть игры</ButtonLink>
      </>
    );
  } else if (couple.user2Id) {
    body = (
      <>
        <Emoji name="lock" size={88} className="mx-auto" />
        <h1 className="mt-4 text-[28px] font-extrabold">Эта пара уже собрана</h1>
        <p className="mt-2 text-muted">По одной ссылке может присоединиться только один человек.</p>
        <ButtonLink href="/" className="mt-8">На главную</ButtonLink>
      </>
    );
  } else {
    body = (
      <>
        <div className="flex items-center justify-center -space-x-4">
          <Avatar avatar={inviter.avatar} name={inviter.name} size={96} ring="#FFE3EF" />
          <span className="z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)]"><Emoji name="heart" size={30} /></span>
          <Avatar avatar={me?.avatar ?? "emoji:smile"} name={me?.name} size={96} ring="#EEE8FF" />
        </div>
        <h1 className="mt-6 text-[28px] font-extrabold leading-tight">
          {inviter.name || "Ваш партнёр"} зовёт вас играть вдвоём
        </h1>
        <p className="mt-2 text-muted">Отвечайте каждый со своего телефона и смотрите, где ваши ответы совпали.</p>
        <div className="mt-8 w-full">
          {me ? <JoinButton code={couple.inviteCode} /> : <ButtonLink href={`/join/${couple.inviteCode}/accept`} prefetch={false} size="lg" className="w-full">Присоединиться</ButtonLink>}
        </div>
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5">
      <header className="py-4"><Logo /></header>
      <div className="flex flex-1 flex-col items-center justify-center pb-20 text-center">{body}</div>
      <p className="pb-6 text-center text-xs text-muted"><Link href="/legal/privacy" className="underline">Ответы видите только вы двое</Link></p>
    </main>
  );
}
