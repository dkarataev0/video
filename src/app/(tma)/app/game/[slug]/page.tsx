"use client";
import { m } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { QuestionFlow } from "@/components/app/QuestionFlow";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { Splash, ErrorScreen } from "@/components/tma/Screens";
import { useMainButton, useSecondaryButton } from "@/components/tma/BottomButtons";
import { useLiveRefresh, useSession } from "@/components/tma/Session";
import { useApi, invalidate } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { haptic, popup } from "@/lib/tg/webapp";
import { ymGoal } from "@/components/Metrika";
import { FORMAT_BY_KEY, PASTELS, type FormatKey } from "@/lib/catalog";
import type { AnswerValue } from "@/lib/answers";
import { askPartner } from "../../premium/actions";

type Person = { name: string; avatar: string | null };
type GameState = {
  game: { id: string; slug: string; title: string; description: string; format: FormatKey; isAdult: boolean; category: string; total: number };
  access: "free" | "daily" | "premium" | "pack" | "locked";
  locked: boolean;
  needsAge: boolean;
  questions: { id: string; text: string; options: string[] }[];
  answers: Record<string, AnswerValue | null>;
  meDone: boolean;
  partnerDone: boolean;
  me: Person;
  partner: Person | null;
};

export default function GamePage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const path = `/api/games/${slug}`;
  const { data, error, reload } = useApi<GameState>(path);
  useLiveRefresh(reload);

  useEffect(() => {
    if (data?.meDone && data.partnerDone && !data.locked) router.replace(`/app/game/${slug}/results`);
  }, [data, router, slug]);

  if (error) return <ErrorScreen title="Игра не найдена" text={error.message} />;
  if (!data) return <Splash />;
  if (data.needsAge) return <AgeGate onConfirm={async () => { await api("/api/age-confirm", { method: "POST" }); invalidate(path); reload(); }} />;
  if (data.locked) return <LockedPreview s={data} />;
  if (data.meDone) return <Waiting s={data} />;
  return (
    <QuestionFlow
      key={data.game.id}
      game={data.game}
      questions={data.questions}
      answers={data.answers}
      me={data.me}
      partner={data.partner}
      onDone={() => { invalidate("/api/"); reload(); }}
    />
  );
}

function AgeGate({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  useMainButton({ text: "Да, мне есть 18", loading: busy, onClick: async () => { setBusy(true); await onConfirm(); } });
  useSecondaryButton({ text: "Нет, вернуться", onClick: () => router.replace("/app") });
  return (
    <div className="flex flex-col items-center pt-10 text-center">
      <Emoji name="fire" size={96} priority />
      <h1 className="mt-4 text-[28px] font-extrabold">Вам есть 18 лет?</h1>
      <p className="mt-2 max-w-sm text-muted">В этой категории откровенные вопросы для взрослых. Подтвердите возраст, чтобы продолжить — мы спросим один раз.</p>
    </div>
  );
}

/** Платная игра в каталоге: название, число вопросов, первый вопрос открыт, «Открыть с Premium» */
function LockedPreview({ s }: { s: GameState }) {
  const router = useRouter();
  const f = FORMAT_BY_KEY[s.game.format];
  const pal = PASTELS[f.color];
  const q = s.questions[0];
  useMainButton({ text: "Открыть с Premium", shine: true, onClick: () => router.push(`/app/premium?game=${s.game.slug}`) });
  useSecondaryButton(s.partner ? { text: "Попросить партнёра", onClick: () => askPartner(s.partner!.name) } : null);
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[28px] p-5" style={{ background: pal.bg }}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold tracking-wider" style={{ color: pal.ink }}>{f.label}</span>
          <span className="flex items-center gap-1 rounded-full bg-card/80 px-2 py-0.5 text-[11px] font-extrabold text-muted"><Emoji name="lock" size={14} /> PREMIUM</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="flex-1 text-[26px] font-extrabold leading-tight">{s.game.title}</h1>
          <Emoji name={f.emoji} size={64} />
        </div>
        <p className="mt-1 text-sm text-muted">{s.game.category} · {s.game.total} вопросов · {s.game.description}</p>
      </div>
      {q && (
        <div className="rounded-[24px] bg-card p-5 ring-1 ring-line">
          <p className="text-[12px] font-extrabold tracking-wider text-accent">ПЕРВЫЙ ВОПРОС</p>
          <p className="mt-1 text-[20px] font-extrabold leading-snug">{q.text}</p>
          {q.options.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {q.options.map((o) => <span key={o} className="rounded-full bg-soft px-3 py-2 text-sm font-bold">{o}</span>)}
            </div>
          )}
          <div className="mt-4 flex flex-col gap-1.5" aria-hidden="true">
            {Array.from({ length: Math.min(3, s.game.total - 1) }, (_, k) => (
              <div key={k} className="h-4 rounded-full bg-soft" style={{ width: `${85 - k * 15}%` }} />
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">Ещё {s.game.total - 1} вопросов — с Premium. Платит один, играете оба.</p>
        </div>
      )}
    </div>
  );
}

function Waiting({ s }: { s: GameState }) {
  const router = useRouter();
  const { boot } = useSession();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const f = FORMAT_BY_KEY[s.game.format];
  const partner = s.partner;

  const remind = async () => {
    setBusy(true);
    try {
      const r = await api<{ sent: boolean; reason?: string; minutes?: number }>("/api/remind", { method: "POST", json: { gameId: s.game.id } });
      if (r.sent) { haptic.success(); setMsg("Напомнили в Telegram 💌"); ymGoal("partner_reminded"); }
      else if (r.reason === "cooldown") setMsg(`Уже напомнили. Повторить можно через ${r.minutes} мин.`);
      else {
        await popup({ title: "Бот не может написать партнёру", message: `${partner?.name ?? "Партнёр"} ещё не разрешил(а) сообщения от бота. Отправьте ссылку на игру сами.`, buttons: [{ type: "ok" }] });
        const { shareInviteLink } = await import("@/components/ShareInvite");
        shareInviteLink(boot.couple.inviteLink.replace(/startapp=[^&]+/, `startapp=game_${s.game.id}`));
      }
    } finally {
      setBusy(false);
    }
  };

  useMainButton(partner ? { text: "Напомнить партнёру", onClick: remind, loading: busy } : { text: "Пригласить партнёра", onClick: () => router.push("/app/invite") });
  useSecondaryButton({ text: "К другим играм", onClick: () => router.replace("/app") });

  return (
    <div className="flex flex-col items-center pt-8 text-center">
      <m.div animate={{ y: [0, -10, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
        <Emoji name="hourglass" size={96} priority />
      </m.div>
      <p className="mt-4 text-[12px] font-extrabold tracking-wider text-accent">{f.label}</p>
      <h1 className="mt-1 text-[28px] font-extrabold leading-tight">Ваши ответы сохранены!</h1>
      {partner ? (
        <>
          <p className="mt-2 max-w-sm text-muted">Результаты «{s.game.title}» откроются, как только {partner.name} тоже ответит. Экран обновится сам.</p>
          <div className="mt-6 flex items-center gap-3 rounded-full bg-card px-4 py-2 shadow-[var(--shadow-soft)]">
            <Avatar avatar={partner.avatar} name={partner.name} size={36} done={false} />
            <span className="text-sm font-bold">{partner.name} ещё отвечает…</span>
          </div>
        </>
      ) : (
        <p className="mt-2 max-w-sm text-muted">Пригласите партнёра — когда он ответит, вы увидите, где совпали.</p>
      )}
      {msg && <p role="status" className="mt-5 max-w-sm rounded-2xl bg-mint px-4 py-3 text-sm font-bold">{msg}</p>}
    </div>
  );
}
