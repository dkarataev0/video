"use client";
/* eslint-disable @next/next/no-img-element */
import { AnimatePresence, m } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { MatchRing } from "@/components/app/MatchRing";
import { Splash, ErrorScreen } from "@/components/tma/Screens";
import { useMainButton, useSecondaryButton } from "@/components/tma/BottomButtons";
import { useBackHandler } from "@/components/tma/TelegramProvider";
import { useApi, useMediaUrl } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { haptic } from "@/lib/tg/webapp";
import { describeWho, type AnswerValue } from "@/lib/answers";
import { plural } from "@/lib/format";
import { FORMAT_BY_KEY, PASTELS, GAMES_LABEL, PAID_GAMES_LABEL, type FormatKey } from "@/lib/catalog";

type Person = { id: string; name: string; avatar: string | null };
type Results = {
  game: { id: string; slug: string; title: string; format: FormatKey };
  me: Person;
  partner: Person;
  rows: { id: string; text: string; a: AnswerValue | null; b: AnswerValue | null; match: boolean }[];
  matches: number;
  total: number;
  pct: number | null;
  firstEver: boolean;
  showPaywall: boolean;
};

export default function ResultsPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { data, error } = useApi<Results>(`/api/games/${slug}/results`);
  const [paywall, setPaywall] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    if (!data || shown.current) return;
    shown.current = true;
    if (data.matches > 0) haptic.success();
    if (data.showPaywall) {
      // Пейвол — сразу после первого просмотра результатов, поверх них (результаты остаются доступны)
      const t = setTimeout(() => {
        setPaywall(true);
        api("/api/track", { method: "POST", json: { name: "paywall_shown", props: { game: data.game.slug, matches: data.matches } } }).catch(() => {});
      }, 1600);
      return () => clearTimeout(t);
    }
  }, [data]);

  useBackHandler(paywall ? () => setPaywall(false) : () => router.replace("/app"));

  if (error?.status === 409) {
    router.replace(`/app/game/${slug}`);
    return <Splash />;
  }
  if (error) return <ErrorScreen title="Не получилось открыть результаты" text={error.message} />;
  if (!data) return <Splash />;
  return (
    <>
      <ResultsView r={data} hidden={paywall} />
      <AnimatePresence>{paywall && <Paywall r={data} onClose={() => setPaywall(false)} />}</AnimatePresence>
    </>
  );
}

function ResultsView({ r, hidden }: { r: Results; hidden: boolean }) {
  const router = useRouter();
  const f = FORMAT_BY_KEY[r.game.format];
  const pal = PASTELS[f.color];
  const meName = r.me.name || "Я";
  const pName = r.partner.name || "Партнёр";
  const verdict =
    r.pct === null ? "Сравните ответы и обсудите их вместе" :
    r.pct >= 80 ? "Вы на одной волне!" :
    r.pct >= 50 ? "Отличная совместимость" :
    r.pct >= 25 ? "Есть что обсудить" : "Противоположности притягиваются";

  useMainButton(hidden ? null : { text: "Следующая игра", onClick: () => router.replace("/app") });

  return (
    <div className="flex flex-col gap-5 pt-2" aria-hidden={hidden || undefined}>
      <section className="flex flex-col items-center rounded-[28px] p-6 text-center" style={{ background: pal.bg }}>
        <span className="text-[11px] font-extrabold tracking-wider" style={{ color: pal.ink }}>{f.label} · РЕЗУЛЬТАТЫ</span>
        <h1 className="mt-1 text-[26px] font-extrabold leading-tight">{r.game.title}</h1>
        <div className="mt-5 flex items-center gap-4">
          <Avatar avatar={r.me.avatar} name={meName} size={56} />
          {r.pct !== null ? <MatchRing value={r.pct} /> : <Emoji name={f.emoji} size={88} />}
          <Avatar avatar={r.partner.avatar} name={pName} size={56} />
        </div>
        <p className="mt-4 text-[18px] font-extrabold">{verdict}</p>
        {r.pct !== null && <p className="text-sm text-muted">Совпало {r.matches} из {r.total}</p>}
      </section>

      <ol className="flex flex-col gap-3">
        {r.rows.map((row, k) => (
          <m.li key={row.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(k * 0.04, 0.3) }}>
            <div className={`rounded-[24px] bg-card p-4 shadow-[var(--shadow-soft)] ${row.match ? "ring-2 ring-accent/70" : "ring-1 ring-line"}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-[16px] font-extrabold leading-snug">{row.text}</p>
                {row.match && <span className="shrink-0 rounded-full bg-badge px-2.5 py-1 text-[12px] font-extrabold text-accent">совпало 💞</span>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <AnswerCell who={meName} avatar={r.me.avatar} v={row.a} format={r.game.format} authorName={meName} otherName={pName} match={row.match} />
                <AnswerCell who={pName} avatar={r.partner.avatar} v={row.b} format={r.game.format} authorName={pName} otherName={meName} match={row.match} />
              </div>
            </div>
          </m.li>
        ))}
      </ol>
    </div>
  );
}

function AnswerCell({
  who, avatar, v, format, authorName, otherName, match,
}: { who: string; avatar: string | null; v: AnswerValue | null; format: FormatKey; authorName: string; otherName: string; match: boolean }) {
  const img = useMediaUrl(v?.kind === "media" ? `/api/media/${v.mediaId}` : null);
  return (
    <div className={`flex min-w-0 flex-col gap-2 rounded-[18px] p-3 ${match ? "bg-pink" : "bg-soft"}`}>
      <div className="flex items-center gap-1.5">
        <Avatar avatar={avatar} name={who} size={22} ring="transparent" />
        <span className="truncate text-[12px] font-bold text-muted">{who}</span>
      </div>
      {!v ? (
        <span className="text-sm text-muted">—</span>
      ) : v.kind === "media" ? (
        <div className="overflow-hidden rounded-xl bg-white">
          {img ? <img src={img} alt={`Ответ: ${who}`} className="aspect-[4/3] w-full object-cover" /> : <div className="aspect-[4/3] w-full animate-pulse bg-line" />}
        </div>
      ) : v.kind === "text" ? (
        <p className="whitespace-pre-wrap break-words text-[15px] font-bold leading-snug">{v.text}</p>
      ) : (
        <p className="text-[15px] font-extrabold leading-snug">{format === "WHO_MORE" ? describeWho(v.value, authorName, otherName) : v.value}</p>
      )}
    </div>
  );
}

const PERKS: [string, string][] = [
  ["sparkles", `${GAMES_LABEL} игр во всех 10 форматах`],
  ["hearts", "Платит один — играете оба"],
  ["fire", "Темы 18+, путешествия, Новый год и другие"],
  ["calendar", "Новые игры и вопросы регулярно"],
];

/** «Ещё 20+ игр для вас двоих» — после первого просмотра результатов */
function Paywall({ r, onClose }: { r: Results; onClose: () => void }) {
  const router = useRouter();
  useMainButton({ text: "Открыть Premium", shine: true, onClick: () => router.push("/app/premium?from=results") });
  useSecondaryButton({ text: "Позже", onClick: onClose });
  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pw-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/40"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <m.div
        className="w-full max-w-[560px] rounded-t-[32px] bg-bg px-5 pt-6 text-center"
        style={{ paddingBottom: "calc(24px + var(--tg-safe-area-inset-bottom, 0px) + var(--tg-content-safe-area-inset-bottom, 0px))" }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 260 }}
        onClick={(e) => e.stopPropagation()}
      >
        <Emoji name="crown" size={84} className="mx-auto" priority />
        {r.pct !== null && (
          <p className="mx-auto mt-3 inline-block rounded-full bg-badge px-4 py-1.5 text-sm font-extrabold text-accent">
            У вас {r.matches} {plural(r.matches, "совпадение", "совпадения", "совпадений")} из {r.total}
          </p>
        )}
        <h2 id="pw-title" className="mt-3 text-[28px] font-extrabold leading-tight">Ещё {PAID_GAMES_LABEL} игр для вас двоих</h2>
        <p className="mx-auto mt-2 max-w-sm text-muted">Узнайте друг о друге ещё больше — по новой игре каждый вечер.</p>
        <ul className="mt-5 flex flex-col gap-2 text-left">
          {PERKS.map(([e, t]) => (
            <li key={t} className="flex items-center gap-3 rounded-[20px] bg-card px-4 py-2.5 ring-1 ring-line">
              <Emoji name={e} size={28} />
              <span className="font-bold">{t}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">Автопродление каждые 30 дней. Отключить можно в любой момент в профиле.</p>
      </m.div>
    </m.div>
  );
}

