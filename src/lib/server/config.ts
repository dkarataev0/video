import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";
import { env } from "./env";

/**
 * Цены и параметры, которые меняются без релиза: таблица app_config (ключ → JSON).
 * Пример A/B-теста цены: INSERT INTO app_config (key, value, updated_at) VALUES ('premium_price_variants', '[149, 199]', now());
 */
export type AppConfig = {
  premiumPriceStars: number;
  premiumPriceVariants: number[] | null;
  winbackPriceStars: number;
  giftPriceStars: number;
  packPriceStars: number;
  trialDays: number;
};

let cache: { at: number; value: AppConfig } | null = null;

export async function getConfig(): Promise<AppConfig> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value;
  const rows = await db.appConfig.findMany();
  const kv = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, unknown>;
  const num = (k: string, d: number) => (typeof kv[k] === "number" && (kv[k] as number) > 0 ? (kv[k] as number) : d);
  const premium = num("premium_price_stars", env.defaultPriceStars);
  const variants = Array.isArray(kv.premium_price_variants) ? (kv.premium_price_variants as unknown[]).filter((x): x is number => typeof x === "number" && x > 0) : [];
  const value: AppConfig = {
    premiumPriceStars: premium,
    premiumPriceVariants: variants.length ? variants : null,
    winbackPriceStars: num("winback_price_stars", Math.max(1, Math.round(premium * 0.6))),
    giftPriceStars: num("gift_price_stars", premium),
    packPriceStars: num("pack_price_stars", Math.max(1, Math.round(premium * 0.5))),
    trialDays: num("trial_days", 3),
  };
  cache = { at: Date.now(), value };
  return value;
}

export function invalidateConfig() {
  cache = null;
}

/** Цена подписки для пары с учётом A/B-теста: вариант стабилен для пары */
export async function priceForCouple(coupleId: string) {
  const c = await getConfig();
  if (!c.premiumPriceVariants) return { price: c.premiumPriceStars, variant: "default" };
  const h = createHash("sha256").update(coupleId).digest().readUInt32BE(0);
  const i = h % c.premiumPriceVariants.length;
  return { price: c.premiumPriceVariants[i], variant: `v${i}` };
}
