/**
 * Настройка бота: webhook с secret_token, Menu Button → Mini App, команды.
 *   npm run bot:setup
 * Нужны BOT_TOKEN, WEBHOOK_SECRET, NEXT_PUBLIC_SITE_URL (https). TELEGRAM_TEST_ENV=true — тестовое окружение.
 */
import { Api } from "grammy";
import { setupBot } from "../src/lib/bot-setup";

const token = process.env.BOT_TOKEN;
const secret = process.env.WEBHOOK_SECRET;
const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

function die(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}
if (!token) die("BOT_TOKEN не задан");
if (!secret || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) die("WEBHOOK_SECRET: 16–256 символов A-Z a-z 0-9 _ - (openssl rand -hex 32)");
if (!site.startsWith("https://")) die("NEXT_PUBLIC_SITE_URL должен быть https:// — Telegram не открывает Mini App и не шлёт webhook по http");

async function main() {
  const api = new Api(token!, { environment: process.env.TELEGRAM_TEST_ENV === "true" ? "test" : "prod" });
  const r = await setupBot(api, site, secret!);
  r.log.forEach((l) => console.log(`✔ ${l}`));
  if (process.env.BOT_USERNAME && process.env.BOT_USERNAME.replace(/^@/, "") !== r.username) {
    console.warn(`⚠ BOT_USERNAME=${process.env.BOT_USERNAME}, а токен от @${r.username}`);
  }
  console.log(`\nMini App: https://t.me/${r.username}/${process.env.APP_SHORT_NAME || "<APP_SHORT_NAME>"}`);
}

main().catch((e) => die(e instanceof Error ? e.message : String(e)));
