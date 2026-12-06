"use client";
import { useMemo, useState } from "react";
import { haptic } from "@/lib/tg/webapp";
import { GameCard, type GameCardData } from "./GameCard";
import { Emoji } from "../ui/Emoji";
import { CATEGORIES, FORMATS } from "@/lib/catalog";

type Card = GameCardData & { categorySlug: string };
type Person = { name: string; avatar: string | null };

export function Catalog({ cards, topics, me, partner }: { cards: Card[]; topics: string[]; me: Person; partner: Person | null }) {
  const [mode, setMode] = useState<"topics" | "formats">("topics");
  const [filter, setFilter] = useState<string | null>(null);

  const chips = mode === "topics"
    ? CATEGORIES.filter((c) => cards.some((g) => g.categorySlug === c.slug)).map((c) => ({ id: c.slug, title: c.title, emoji: c.emoji }))
    : FORMATS.filter((f) => cards.some((g) => g.format === f.key)).map((f) => ({ id: f.key, title: f.title, emoji: f.emoji }));

  const list = useMemo(() => {
    const filtered = filter ? cards.filter((c) => (mode === "topics" ? c.categorySlug : c.format) === filter) : cards;
    // Выбранные в онбординге темы — первыми
    return [...filtered].sort((a, b) => Number(topics.includes(b.categorySlug)) - Number(topics.includes(a.categorySlug)));
  }, [cards, filter, mode, topics]);

  return (
    <div>
      <div role="tablist" aria-label="Группировка" className="mb-3 inline-flex rounded-full bg-soft p-1">
        {(["topics", "formats"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            onClick={() => { haptic.select(); setMode(k); setFilter(null); }}
            className={`h-9 rounded-full px-4 text-sm font-extrabold transition ${mode === k ? "bg-card text-ink shadow" : "text-muted"}`}
          >
            {k === "topics" ? "По темам" : "По форматам"}
          </button>
        ))}
      </div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Фильтр">
        <Chip on={!filter} onClick={() => setFilter(null)}>Все</Chip>
        {chips.map((c) => (
          <Chip key={c.id} on={filter === c.id} onClick={() => setFilter(filter === c.id ? null : c.id)}>
            <Emoji name={c.emoji} size={20} /> {c.title}
          </Chip>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((g) => <GameCard key={g.slug} g={g} me={me} partner={partner} />)}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-extrabold transition ${on ? "bg-accent text-white" : "bg-card text-ink ring-1 ring-line"}`}
    >
      {children}
    </button>
  );
}
