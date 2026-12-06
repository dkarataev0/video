import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { invalidateConfig } from "@/lib/server/config";

const KEYS = new Set(["premium_price_stars", "premium_price_variants", "winback_price_stars", "gift_price_stars", "pack_price_stars", "trial_days"]);

/** Цены без релиза. value = число или массив чисел (A/B), null — удалить ключ */
export const POST = withAuth(async (req, { isAdmin }) => {
  if (!isAdmin) return fail("forbidden", 403);
  const { key, value } = await req.json().catch(() => ({}));
  if (!KEYS.has(key)) return fail("unknown key");
  const ok = value === null || (typeof value === "number" && value > 0 && value <= 10000) || (Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === "number" && v > 0 && v <= 10000));
  if (!ok) return fail("bad value");
  if (value === null) await db.appConfig.deleteMany({ where: { key } });
  else await db.appConfig.upsert({ where: { key }, update: { value }, create: { key, value } });
  invalidateConfig();
  return json({ ok: true });
});
