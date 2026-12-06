import { webhookCallback } from "grammy";
import { getBot } from "@/lib/server/bot";
import { env } from "@/lib/server/env";

/** Webhook бота. Telegram присылает X-Telegram-Bot-Api-Secret-Token = WEBHOOK_SECRET (задаётся в setWebhook). */
export async function POST(req: Request) {
  const bot = getBot();
  if (!bot || !env.webhookSecret) return new Response("bot not configured", { status: 503 });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== env.webhookSecret) return new Response("unauthorized", { status: 401 });
  return webhookCallback(bot, "std/http", { secretToken: env.webhookSecret, timeoutMilliseconds: 9000 })(req);
}
