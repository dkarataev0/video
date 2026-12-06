"use client";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { Logo } from "@/components/ui/Logo";
import { GameCard, type GameCardData } from "@/components/app/GameCard";
import { Catalog } from "@/components/app/Catalog";
import { Splash } from "@/components/tma/Screens";
import { useSession, useLiveRefresh, type PremiumView } from "@/components/tma/Session";
import { useApi } from "@/lib/tg/hooks";
import { PREMIUM_GAMES_COUNT, type FormatKey } from "@/lib/catalog";

type Home = {
  me: { name: string; avatar: string | null; topics: string[] };
  couple: { partner: { name: string; avatar: string | null } | null; streak: number };
  premium: PremiumView;
  dailySlug: string | null;
  games: (Omit<GameCardData, "categoryTitle" | "format"> & { format: FormatKey; category: { slug: string; title: string } })[];
};

const daysLeft = (iso: string) => Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400_000));

export default function HomePage() {
  const { boot } = useSession();
  const { data, reload } = useApi<Home>("/api/home");
  useLiveRefresh(reload);
  if (!data || !boot.user.onboarded) return <Splash />;

  const me = { name: data.me.name, avatar: data.me.avatar };
  const partner = data.couple.partner;
  const cards = data.games.map((g) => ({ ...g, categoryTitle: g.category.title, categorySlug: g.category.slug }));
  const daily = cards.find((g) => g.slug === data.dailySlug);
  const starter = cards.filter((g) => g.isFree);
  const waitingOnMe = cards.filter((c) => c.partnerDone && !c.meDone && !c.locked).length;
  const p = data.premium;

  return (
    <div className="flex flex-col gap-7">
      <header className="flex items-center justify-between">
        <Logo href="/app" />
        <div className="flex items-center gap-2">
          {boot.isAdmin && <Link href="/app/admin" aria-label="Статистика" className="flex h-11 items-center rounded-full bg-soft px-4 text-sm font-extrabold">📊</Link>}
          <Link href="/app/profile" aria-label="Профиль" className="flex h-11 w-11 items-center justify-center rounded-full">
            <Avatar avatar={me.avatar} name={me.name} size={40} ring="var(--p-pink)" />
          </Link>
        </div>
      </header>

      <section aria-label="Ваша пара" className="flex items-center gap-4 rounded-[28px] bg-gradient-to-br from-pink to-lavender p-5">
        <div className="flex items-center -space-x-3">
          <Avatar avatar={me.avatar} name={me.name} size={60} />
          <span className="z-10 flex h-8 w-8 items-center justify-center rounded-full bg-card shadow"><Emoji name="heart" size={20} /></span>
          {partner ? (
            <Avatar avatar={partner.avatar} name={partner.name} size={60} />
          ) : (
            <Link href="/app/invite" aria-label="Пригласить партнёра" className="flex h-[60px] w-[60px] items-center justify-center rounded-full border-2 border-dashed border-accent/50 bg-card/70 text-3xl font-bold text-accent">+</Link>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {partner ? (
            <>
              <p className="truncate text-[18px] font-extrabold">{me.name} и {partner.name}</p>
              <p className="text-[14px] text-muted">
                {data.couple.streak > 0 ? `🔥 Серия: ${data.couple.streak} дн. подряд` : waitingOnMe > 0 ? `Партнёр ждёт ваших ответов: ${waitingOnMe}` : "Выберите игру и отвечайте 💞"}
              </p>
            </>
          ) : (
            <>
              <p className="text-[18px] font-extrabold">Пригласите партнёра</p>
              <p className="text-[14px] text-muted">Отвечайте уже сейчас — результаты откроются, когда ответите оба.</p>
              <Link href="/app/invite" className="mt-1 inline-flex min-h-11 items-center text-[14px] font-extrabold text-accent">Отправить ссылку ›</Link>
            </>
          )}
        </div>
      </section>

      {p.source === "trial" && p.until && (
        <Link href="/app/premium" className="flex min-h-11 items-center gap-3 rounded-[22px] bg-lemon px-4 py-3">
          <Emoji name="gift" size={32} />
          <p className="flex-1 text-[14px] font-bold">Пробный Premium: осталось {daysLeft(p.until)} дн. Все игры открыты.</p>
          <span className="font-extrabold text-accent">›</span>
        </Link>
      )}

      {daily && (
        <section aria-labelledby="daily-title">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="daily-title" className="text-[24px] font-extrabold">Игра дня</h2>
            <span className="rounded-full bg-badge px-3 py-1 text-[12px] font-extrabold text-accent">бесплатно сегодня</span>
          </div>
          <GameCard g={daily} me={me} partner={partner} />
        </section>
      )}

      <section aria-labelledby="starter-title">
        <div className="mb-3 flex items-end justify-between">
          <h2 id="starter-title" className="text-[24px] font-extrabold">Стартер</h2>
          <span className="rounded-full bg-badge px-3 py-1 text-[12px] font-extrabold text-accent">всегда бесплатно</span>
        </div>
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
          {starter.map((g) => <GameCard key={g.slug} g={g} me={me} partner={partner} wide />)}
        </div>
      </section>

      {!p.active && (
        <Link href="/app/premium" className="flex items-center gap-4 rounded-[26px] bg-accent-gradient p-5 text-white shadow-[var(--shadow-accent)]">
          <Emoji name="crown" size={56} />
          <div className="flex-1">
            <p className="text-[18px] font-extrabold">Premium для вас двоих</p>
            <p className="text-[14px] text-white/90">Все {PREMIUM_GAMES_COUNT} игр и темы. Платит один — играют оба.</p>
          </div>
          <span aria-hidden="true" className="text-2xl font-extrabold">›</span>
        </Link>
      )}

      <section aria-labelledby="catalog-title">
        <h2 id="catalog-title" className="mb-3 text-[24px] font-extrabold">Все игры</h2>
        <Catalog cards={cards} topics={data.me.topics} me={me} partner={partner} />
      </section>
    </div>
  );
}
