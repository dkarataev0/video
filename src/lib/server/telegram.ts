import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env, SITE_URL } from "./env";

/** Проверка данных Telegram Login: https://core.telegram.org/widgets/login#checking-authorization */
export function verifyTelegramAuth(data: Record<string, string | number>) {
  const { hash, ...rest } = data;
  if (!hash || !env.telegramBotToken) return false;
  const checkString = Object.keys(rest)
    .filter((k) => rest[k] !== undefined && rest[k] !== null && rest[k] !== "")
    .sort()
    .map((k) => `${k}=${rest[k]}`)
    .join("\n");
  const secret = createHash("sha256").update(env.telegramBotToken).digest();
  const calc = createHmac("sha256", secret).update(checkString).digest("hex");
  const ok = calc.length === String(hash).length && timingSafeEqual(Buffer.from(calc), Buffer.from(String(hash)));
  const fresh = Date.now() / 1000 - Number(rest.auth_date) < 60 * 60 * 24;
  return ok && fresh;
}

export const telegramBotId = () => env.telegramBotToken.split(":")[0];

/** Сообщение пользователю от бота (работает, если он разрешил боту писать при входе) */
export async function sendTelegramMessage(chatId: string, text: string, button?: { text: string; url: string }) {
  if (!env.telegramBotToken) return { ok: false, error: "bot_not_configured" as const };
  const res = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      reply_markup: button ? { inline_keyboard: [[button]] } : undefined,
    }),
  });
  const json = await res.json().catch(() => ({}));
  return json.ok ? { ok: true as const } : { ok: false as const, error: (json.description as string) || "send_failed" };
}

export const appUrl = (path: string) => `${SITE_URL}${path}`;
