/* eslint-disable @next/next/no-img-element */
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/server/users";
import { getGameWithState } from "@/lib/server/games";
import { answersMatch, describeWho, parseAnswer, type AnswerValue } from "@/lib/answers";
import { FORMAT_BY_KEY, PASTELS, type FormatKey } from "@/lib/catalog";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { MatchRing } from "@/components/app/MatchRing";

export const metadata: Metadata = { title: "Результаты" };

export default async function ResultsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, couple } = await requireUser();
  const state = await getGameWithState(slug, user, couple);
  if (!state) notFound();
  if (!state.meDone || !state.partnerDone || !couple.partner) redirect(`/app/game/${slug}`);

  const { game } = state;
  const format = game.format as FormatKey;
  const f = FORMAT_BY_KEY[format];
  const pal = PASTELS[f.color];
  const partner = couple.partner;
  const meName = user.name || "Я";
  const pName = partner.name || "Партнёр";
  const mine = new Map(state.mine.map((a) => [a.questionId, parseAnswer(a.value)]));
  const theirs = new Map(state.theirs.map((a) => [a.questionId, parseAnswer(a.value)]));

  const rows = game.questions.map((q) => {
    const a = mine.get(q.id) ?? null;
    const b = theirs.get(q.id) ?? null;
    return { q, a, b, match: answersMatch(format, a, b, user.id, partner.id) };
  });
  const matches = rows.filter((r) => r.match).length;
  const pct = f.scored ? Math.round((matches / Math.max(1, rows.length)) * 100) : null;

  const verdict =
    pct === null ? "Сравните ответы и обсудите их вместе" :
    pct >= 80 ? "Вы на одной волне!" :
    pct >= 50 ? "Отличная совместимость" :
    pct >= 25 ? "Есть что обсудить" : "Противоположности притягиваются";

  return (
    <div className="flex flex-col gap-5 pt-2">
      <section className="flex flex-col items-center rounded-[28px] p-6 text-center" style={{ background: pal.bg }}>
        <span className="text-[11px] font-extrabold tracking-wider" style={{ color: pal.ink }}>{f.label} · РЕЗУЛЬТАТЫ</span>
        <h1 className="mt-1 text-[26px] font-extrabold leading-tight">{game.title}</h1>
        <div className="mt-5 flex items-center gap-4">
          <Avatar avatar={user.avatar} name={meName} size={56} />
          {pct !== null ? <MatchRing value={pct} /> : <Emoji name={f.emoji} size={88} />}
          <Avatar avatar={partner.avatar} name={pName} size={56} />
        </div>
        <p className="mt-4 text-[18px] font-extrabold">{verdict}</p>
        {pct !== null && <p className="text-sm text-muted">Совпало {matches} из {rows.length}</p>}
      </section>

      <ol className="flex flex-col gap-3">
        {rows.map(({ q, a, b, match }, k) => (
          <Reveal as="li" key={q.id} delay={Math.min(k * 0.04, 0.3)}>
            <div
              className={`rounded-[24px] bg-white p-4 shadow-[var(--shadow-soft)] ${match ? "ring-2 ring-accent/70" : "ring-1 ring-line"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[16px] font-extrabold leading-snug">{q.text}</p>
                {match && <span className="shrink-0 rounded-full bg-badge px-2.5 py-1 text-[12px] font-extrabold text-accent">совпало 💞</span>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <AnswerCell who={meName} avatar={user.avatar} v={a} format={format} authorName={meName} otherName={pName} match={match} />
                <AnswerCell who={pName} avatar={partner.avatar} v={b} format={format} authorName={pName} otherName={meName} match={match} />
              </div>
            </div>
          </Reveal>
        ))}
      </ol>

      <div className="flex flex-col gap-2.5 pt-2">
        <ButtonLink href="/app" size="lg">Следующая игра ›</ButtonLink>
      </div>
    </div>
  );
}

function AnswerCell({
  who, avatar, v, format, authorName, otherName, match,
}: { who: string; avatar: string | null; v: AnswerValue | null; format: FormatKey; authorName: string; otherName: string; match: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-2 rounded-[18px] p-3 ${match ? "bg-pink" : "bg-[#F8F6FA]"}`}>
      <div className="flex items-center gap-1.5">
        <Avatar avatar={avatar} name={who} size={22} ring="transparent" />
        <span className="truncate text-[12px] font-bold text-muted">{who}</span>
      </div>
      {!v ? (
        <span className="text-sm text-muted">—</span>
      ) : v.kind === "media" ? (
        <a href={`/api/media/${v.mediaId}`} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl bg-white">
          <img src={`/api/media/${v.mediaId}`} alt={`Ответ: ${who}`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
        </a>
      ) : v.kind === "text" ? (
        <p className="whitespace-pre-wrap break-words text-[15px] font-bold leading-snug">{v.text}</p>
      ) : (
        <p className="text-[15px] font-extrabold leading-snug">
          {format === "WHO_MORE" ? describeWho(v.value, authorName, otherName) : v.value}
        </p>
      )}
    </div>
  );
}
