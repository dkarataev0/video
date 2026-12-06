import "server-only";

export const isDev = process.env.NODE_ENV === "development";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

const DEV_BOT_TOKEN = "000000:dev-mock-token";

export const env = {
  /** В разработке без токена initData подписывается фиктивным ключом (только NODE_ENV=development) */
  botToken: process.env.BOT_TOKEN || (isDev ? DEV_BOT_TOKEN : ""),
  hasRealBot: !!process.env.BOT_TOKEN,
  botUsername: (process.env.BOT_USERNAME || "").replace(/^@/, ""),
  appShortName: process.env.APP_SHORT_NAME || "",
  webhookSecret: process.env.WEBHOOK_SECRET || "",
  defaultPriceStars: Number(process.env.PREMIUM_PRICE_STARS || 199),
  adminIds: (process.env.ADMIN_TELEGRAM_IDS || "").split(",").map((s) => s.trim()).filter(Boolean),
};

/** Ссылка на Mini App: https://t.me/<BOT>/<APP>?startapp=<param> */
export function miniAppLink(startParam?: string) {
  const base = `https://t.me/${env.botUsername || "bot"}/${env.appShortName || "app"}`;
  return startParam ? `${base}?startapp=${encodeURIComponent(startParam)}` : base;
}
