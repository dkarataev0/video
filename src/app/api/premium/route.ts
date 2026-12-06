import { db } from "@/lib/server/db";
import { json, withAuth } from "@/lib/server/api";
import { getPremium } from "@/lib/server/premium";
import { getConfig, priceForCouple } from "@/lib/server/config";
import { premiumView, person } from "@/lib/server/views";
import { PACKS } from "@/lib/catalog";

export const GET = withAuth(async (_req, { user, couple }) => {
  const [premium, cfg, price, expired, gamesCount] = await Promise.all([
    getPremium(couple),
    getConfig(),
    priceForCouple(couple.id),
    db.subscription.findFirst({ where: { coupleId: couple.id, status: "expired" } }),
    db.game.count(),
  ]);
  const packGames = await db.game.groupBy({ by: ["categoryId"], _count: true });
  const cats = await db.category.findMany({ select: { id: true, slug: true } });
  const countFor = (slugs: readonly string[]) =>
    packGames.filter((g) => slugs.includes(cats.find((c) => c.id === g.categoryId)?.slug ?? "")).reduce((s, g) => s + g._count, 0);
  return json({
    premium: premiumView(premium, user.id),
    priceStars: price.price,
    priceVariant: price.variant,
    winback: expired && !premium.active ? { priceStars: cfg.winbackPriceStars } : null,
    giftPriceStars: cfg.giftPriceStars,
    packPriceStars: cfg.packPriceStars,
    packs: PACKS.map((p) => ({ slug: p.slug, title: p.title, emoji: p.emoji, games: countFor(p.categories), owned: premium.packs.includes(p.slug) })),
    partner: person(couple.partner),
    gamesCount,
  });
});
