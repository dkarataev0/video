import { Api } from "grammy";
import { env, SITE_URL } from "@/lib/server/env";
import { setupBot } from "@/lib/bot-setup";

/**
 * Настройка бота прямо с сервера (webhook, Menu Button, команды) — без локального запуска скрипта.
 * Открыть: https://<домен>/api/telegram/setup?secret=<WEBHOOK_SECRET>
 */
export async function GET(req: Request) {
  const secret = new URL(req.url).searchParams.get("secret") || req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!env.webhookSecret || secret !== env.webhookSecret) return new Response("unauthorized", { status: 401 });
  if (!env.hasRealBot) return Response.json({ ok: false, error: "BOT_TOKEN не задан" }, { status: 400 });
  if (!SITE_URL.startsWith("https://")) return Response.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL должен быть https://" }, { status: 400 });
  try {
    const api = new Api(env.botToken, { environment: process.env.TELEGRAM_TEST_ENV === "true" ? "test" : "prod" });
    const r = await setupBot(api, SITE_URL, env.webhookSecret);
    return Response.json({ ok: true, ...r, miniApp: `https://t.me/${r.username}/${env.appShortName || "<APP_SHORT_NAME>"}` });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
