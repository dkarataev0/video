import "server-only";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const env = {
  sessionSecret: process.env.SESSION_SECRET || "dev-insecure-secret-change-me",
  allowDevLogin: process.env.ALLOW_DEV_LOGIN === "true",
  vkClientId: process.env.VK_CLIENT_ID || "",
  yandexClientId: process.env.YANDEX_CLIENT_ID || "",
  yandexClientSecret: process.env.YANDEX_CLIENT_SECRET || "",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramBotName: process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || "",
  yookassaShopId: process.env.YOOKASSA_SHOP_ID || "",
  yookassaSecret: process.env.YOOKASSA_SECRET_KEY || "",
};

if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
  console.warn("[env] SESSION_SECRET не задан — сессии подписываются небезопасным ключом");
}

export const providers = {
  vk: !!env.vkClientId,
  yandex: !!(env.yandexClientId && env.yandexClientSecret),
  telegram: !!(env.telegramBotToken && env.telegramBotName),
  dev: env.allowDevLogin,
};
export type ProvidersState = typeof providers;

/** Безопасный внутренний путь для редиректа после входа */
export function safeReturnTo(v: string | null | undefined, fallback = "/app") {
  if (!v || !v.startsWith("/") || v.startsWith("//")) return fallback;
  return v;
}
