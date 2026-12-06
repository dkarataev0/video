import Link from "next/link";
import { requireUser } from "@/lib/server/users";
import { getPremiumUntil, listGames } from "@/lib/server/games";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { ButtonLink } from "@/components/ui/Button";
import { GameCard, type GameCardData } from "@/components/app/GameCard";
import { Catalog } from "@/components/app/Catalog";
import { PREMIUM_GAMES_COUNT, type FormatKey } from "@/lib/catalog";

export default async function AppHome() {
  const { user, couple } = await requireUser();
  const [games, premiumUntil] = await Promise.all([listGames(user, couple), getPremiumUntil([user.id, couple.partner?.id])]);
  const premium = !!premiumUntil;
  const me = { name: user.name || "Я", avatar: user.avatar };
  const partner = couple.partner ? { name: couple.partner.name || "Партнёр", avatar: couple.partner.avatar } : null;

  const cards: (GameCardData & { categorySlug: string })[] = games.map((g) => ({
    slug: g.slug,
    title: g.title,
    format: g.format as FormatKey,
    isFree: g.isFree,
    isTrending: g.isTrending,
    locked: !g.isFree && !premium,
    meDone: g.meDone,
    partnerDone: g.partnerDone,
    mine: g.mine,
    total: g.total,
    categoryTitle: g.category.title,
    categorySlug: g.category.slug,
  }));
  const starter = cards.filter((c) => c.isFree);
  const waitingOnMe = cards.filter((c) => c.partnerDone && !c.meDone && !c.locked).length;

  return (
    <div className="flex flex-col gap-8 pt-2">
      {/* Пара */}
      <section aria-label="Ваша пара" className="flex items-center gap-4 rounded-[28px] bg-gradient-to-br from-[#FFE3EF] to-[#EEE8FF] p-5">
        <div className="flex items-center -space-x-3">
          <Avatar avatar={me.avatar} name={me.name} size={64} />
          <span className="z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow"><Emoji name="heart" size={20} /></span>
          {partner ? (
            <Avatar avatar={partner.avatar} name={partner.name} size={64} />
          ) : (
            <Link href="/app/invite" aria-label="Пригласить партнёра" className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-accent/50 bg-white/70 text-3xl font-bold text-accent">+</Link>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {partner ? (
            <>
              <p className="truncate text-[18px] font-extrabold">{me.name} и {partner.name}</p>
              <p className="text-[14px] text-muted">
                {waitingOnMe > 0 ? `Партнёр ждёт ваших ответов: ${waitingOnMe}` : "Выберите игру и отвечайте 💞"}
              </p>
            </>
          ) : (
            <>
              <p className="text-[18px] font-extrabold">Пригласите партнёра</p>
              <p className="text-[14px] text-muted">Можно отвечать уже сейчас — результаты откроются, когда ответите оба.</p>
              <Link href="/app/invite" className="mt-1 inline-block text-[14px] font-extrabold text-accent">Отправить ссылку ›</Link>
            </>
          )}
        </div>
      </section>

      {/* Стартер */}
      <section aria-labelledby="starter-title">
        <div className="mb-3 flex items-end justify-between">
          <h2 id="starter-title" className="text-[24px] font-extrabold">Стартер</h2>
          <span className="rounded-full bg-badge px-3 py-1 text-[12px] font-extrabold text-accent">бесплатно</span>
        </div>
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-5 sm:px-5">
          {starter.map((g) => <GameCard key={g.slug} g={g} me={me} partner={partner} wide />)}
        </div>
      </section>

      {!premium && (
        <Link href="/app/premium" className="flex items-center gap-4 rounded-[26px] bg-accent-gradient p-5 text-white shadow-[var(--shadow-accent)] transition hover:-translate-y-0.5">
          <Emoji name="crown" size={56} />
          <div className="flex-1">
            <p className="text-[18px] font-extrabold">Premium для вас двоих</p>
            <p className="text-[14px] text-white/90">Все {PREMIUM_GAMES_COUNT} игр и темы. Без автопродления.</p>
          </div>
          <span aria-hidden="true" className="text-2xl font-extrabold">›</span>
        </Link>
      )}

      {/* Каталог */}
      <section aria-labelledby="catalog-title">
        <h2 id="catalog-title" className="mb-3 text-[24px] font-extrabold">Все игры</h2>
        <Catalog cards={cards} topics={user.topics} me={me} partner={partner} />
      </section>

      {premium && (
        <p className="text-center text-sm text-muted">
          Premium активен до {premiumUntil!.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })} ·{" "}
          <Link href="/app/premium" className="font-bold text-accent">продлить</Link>
        </p>
      )}
      {!partner && <ButtonLink href="/app/invite" variant="soft" className="mx-auto">Пригласить партнёра</ButtonLink>}
    </div>
  );
}
