import "server-only";
import { createHash } from "node:crypto";
import type { Couple, Game, Category } from "@prisma/client";
import { db } from "./db";
import { PACKS } from "@/lib/catalog";

export type PremiumState = {
  active: boolean;
  source: "subscription" | "gift" | "trial" | null;
  until: Date | null;
  trialUntil: Date | null;
  subscription: Awaited<ReturnType<typeof latestSubscription>>;
  packs: string[];
};

/**
 * Telegram списывает продление в момент окончания периода, successful_payment может прийти с задержкой.
 * Пока автопродление включено, Premium не выключаем ещё несколько часов после paid_until.
 */
export const RENEWAL_GRACE_MS = 6 * 3600_000;

export function latestSubscription(coupleId: string) {
  return db.subscription.findFirst({ where: { coupleId }, orderBy: { paidUntil: "desc" }, include: { payer: { select: { id: true, name: true } } } });
}

export async function getPremium(couple: Pick<Couple, "id" | "trialUntil" | "giftUntil">): Promise<PremiumState> {
  const now = new Date();
  const [sub, packs] = await Promise.all([
    latestSubscription(couple.id),
    db.couplePack.findMany({ where: { coupleId: couple.id }, select: { packSlug: true } }),
  ]);
  const candidates: [PremiumState["source"], Date | null | undefined][] = [
    ["subscription", sub && sub.status !== "expired" ? (sub.status === "active" ? new Date(sub.paidUntil.getTime() + RENEWAL_GRACE_MS) : sub.paidUntil) : null],
    ["gift", couple.giftUntil],
    ["trial", couple.trialUntil],
  ];
  const live = candidates.filter(([, d]) => d && d > now) as [PremiumState["source"], Date][];
  // until — реальная дата окончания (без льготных часов)
  const real = (src: PremiumState["source"], d: Date) => (src === "subscription" && sub ? sub.paidUntil : d);
  const until = live.length ? new Date(Math.max(...live.map(([src, d]) => real(src, d).getTime()))) : null;
  return {
    active: live.length > 0,
    source: live[0]?.[0] ?? null,
    until,
    trialUntil: couple.trialUntil,
    subscription: sub,
    packs: packs.map((p) => p.packSlug),
  };
}

/** Дата по Москве — «день» для Игры дня и серий */
export function dayKey(d = new Date()) {
  return new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
}

/** Игра дня: каждый день новая платная игра бесплатно для всех (кроме 18+) */
export async function gameOfDay(d = new Date()) {
  const pool = await db.game.findMany({
    where: { isFree: false, category: { isAdult: false } },
    orderBy: { order: "asc" },
    select: { id: true, slug: true, title: true, format: true },
  });
  if (!pool.length) return null;
  const h = createHash("sha256").update(dayKey(d)).digest().readUInt32BE(0);
  return pool[h % pool.length];
}

export type Access = "free" | "daily" | "premium" | "pack" | "locked";

export function gameAccess(game: Pick<Game, "id" | "isFree"> & { category: Pick<Category, "slug"> }, premium: PremiumState, dailyId: string | null): Access {
  if (game.isFree) return "free";
  if (game.id === dailyId) return "daily";
  if (premium.active) return "premium";
  if (PACKS.some((p) => premium.packs.includes(p.slug) && (p.categories as readonly string[]).includes(game.category.slug))) return "pack";
  return "locked";
}
