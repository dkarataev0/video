"use client";
import Link from "next/link";
import { Avatar } from "../ui/Avatar";
import { Emoji } from "../ui/Emoji";
import { FORMAT_BY_KEY, PASTELS, type FormatKey } from "@/lib/catalog";

export type GameCardData = {
  slug: string;
  title: string;
  format: FormatKey;
  isFree: boolean;
  isTrending: boolean;
  isDaily?: boolean;
  locked: boolean;
  meDone: boolean;
  partnerDone: boolean;
  mine: number;
  total: number;
  categoryTitle: string;
};
type Person = { name: string; avatar: string | null };

export function GameCard({ g, me, partner, wide }: { g: GameCardData; me: Person; partner: Person | null; wide?: boolean }) {
  const f = FORMAT_BY_KEY[g.format];
  const pal = PASTELS[f.color];
  const both = g.meDone && g.partnerDone;
  const cta = both ? "РЕЗУЛЬТАТЫ" : g.locked ? "С PREMIUM" : both ? "РЕЗУЛЬТАТЫ" : g.meDone ? "ЖДЁМ ПАРТНЁРА" : g.mine > 0 ? "ПРОДОЛЖИТЬ" : "ОТВЕТИТЬ";
  // Закрытая игра открывается с первым вопросом и кнопкой «Открыть с Premium»; результаты пройденных игр видны всегда
  const href = both ? `/app/game/${g.slug}/results` : `/app/game/${g.slug}`;
  return (
    <Link
      href={href}
      className={`group relative flex flex-col overflow-hidden rounded-[26px] p-4 transition-transform duration-200 active:scale-[0.98] ${wide ? "w-[250px] shrink-0 snap-start" : ""}`}
      style={{ background: pal.bg }}
      aria-label={`${f.title}: ${g.title}. ${g.locked ? "Доступно в Premium" : cta.toLowerCase()}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-extrabold tracking-wider" style={{ color: pal.ink }}>{f.label}</span>
        {g.isDaily ? (
          <span className="rounded-full bg-card/85 px-2 py-0.5 text-[11px] font-extrabold text-accent">☀️ игра дня</span>
        ) : g.locked ? (
          <span className="flex items-center gap-1 rounded-full bg-card/80 px-2 py-0.5 text-[11px] font-extrabold text-muted"><Emoji name="lock" size={14} /> PREMIUM</span>
        ) : g.isTrending ? (
          <span className="rounded-full bg-card/85 px-2 py-0.5 text-[11px] font-extrabold text-accent">🔥 тренд</span>
        ) : g.isFree ? (
          <span className="rounded-full bg-card/85 px-2 py-0.5 text-[11px] font-extrabold text-accent">FREE</span>
        ) : null}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <h3 className="flex-1 text-[18px] font-extrabold leading-tight">{g.title}</h3>
        <Emoji name={f.emoji} size={52} className={`shrink-0 transition-transform duration-300 ${g.locked ? "opacity-70 grayscale-[30%]" : ""}`} />
      </div>
      <p className="mt-1 text-[12px] font-bold text-muted">{g.categoryTitle} · {g.total} вопр.</p>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center -space-x-2">
          <Avatar avatar={me.avatar} name={me.name} size={32} ring={pal.bg} done={g.meDone} />
          {partner && <Avatar avatar={partner.avatar} name={partner.name} size={32} ring={pal.bg} done={g.partnerDone} />}
        </div>
        <span
          className={`inline-flex h-9 items-center rounded-full px-4 text-[12px] font-extrabold tracking-wide ${(g.locked && !both) || (g.meDone && !both) ? "bg-card/80 text-ink" : "bg-accent-gradient text-white shadow-[0_6px_14px_rgba(214,61,134,.25)]"}`}
        >
          {cta} ›
        </span>
      </div>
    </Link>
  );
}
